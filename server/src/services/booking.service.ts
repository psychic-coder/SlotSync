import mongoose, { Types, type HydratedDocument } from 'mongoose';
import {
  Booking,
  type BookingRecord,
  type BookingStatus,
} from '../models/Booking';
import { Resource, type ResourceRecord } from '../models/Resource';
import type { UserRole } from '../models/User';
import { WaitlistEntry } from '../models/WaitlistEntry';
import { AppError, notFound } from '../utils/AppError';
import type {
  AdminBookingsQuery,
  BookingWindowInput,
  MyBookingsQuery,
} from '../validators/booking.schema';
import { getUtcDayBounds } from '../utils/utcDate';

type BookingResource = Pick<
  ResourceRecord,
  'isActive' | 'openHour' | 'closeHour' | 'maxDurationMins'
>;

export type BookingWindowErrorCode =
  | 'INVALID_RANGE'
  | 'IN_PAST'
  | 'MISALIGNED'
  | 'TOO_LONG'
  | 'OUTSIDE_HOURS'
  | 'RESOURCE_INACTIVE';

export interface BookingWindowError {
  code: BookingWindowErrorCode;
  message: string;
}

const isQuarterHourBoundary = (date: Date): boolean =>
  date.getTime() % (15 * 60 * 1000) === 0;

export const validateBookingWindow = (
  resource: BookingResource,
  start: Date,
  end: Date,
  now: Date,
): BookingWindowError | null => {
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start.getTime() >= end.getTime()
  ) {
    return {
      code: 'INVALID_RANGE',
      message: 'Booking start must be before booking end',
    };
  }

  if (start.getTime() <= now.getTime()) {
    return {
      code: 'IN_PAST',
      message: 'Booking start must be in the future',
    };
  }

  if (!isQuarterHourBoundary(start) || !isQuarterHourBoundary(end)) {
    return {
      code: 'MISALIGNED',
      message: 'Booking start and end must align to 15-minute boundaries',
    };
  }

  const durationMins = (end.getTime() - start.getTime()) / 60_000;

  if (durationMins > resource.maxDurationMins) {
    return {
      code: 'TOO_LONG',
      message: 'Booking exceeds the resource maximum duration',
    };
  }

  const dayStart = Date.UTC(
    start.getUTCFullYear(),
    start.getUTCMonth(),
    start.getUTCDate(),
  );
  const dayEnd = dayStart + 24 * 60 * 60 * 1000;
  const openTime = dayStart + resource.openHour * 60 * 60 * 1000;
  const closeTime = dayStart + resource.closeHour * 60 * 60 * 1000;

  if (
    start.getTime() < openTime ||
    start.getTime() >= dayEnd ||
    end.getTime() > closeTime ||
    end.getTime() > dayEnd
  ) {
    return {
      code: 'OUTSIDE_HOURS',
      message: 'Booking must fit within one UTC operating day',
    };
  }

  if (!resource.isActive) {
    return {
      code: 'RESOURCE_INACTIVE',
      message: 'This resource is not active',
    };
  }

  return null;
};

const throwWindowError = (error: BookingWindowError): never => {
  const statusCode = error.code === 'RESOURCE_INACTIVE' ? 409 : 422;
  throw new AppError(statusCode, error.code, error.message);
};

export const findAndLockResource = async (
  resourceId: string,
  session: mongoose.ClientSession,
): Promise<HydratedDocument<ResourceRecord>> => {
  const resource = await Resource.findById(resourceId).session(session).exec();

  if (!resource) {
    throw notFound('Resource was not found');
  }

  const lockedResource = await Resource.findOneAndUpdate(
    { _id: resource._id, isActive: true },
    { $inc: { version: 1 } },
    { new: true, session },
  ).exec();

  if (!lockedResource) {
    throw new AppError(409, 'RESOURCE_INACTIVE', 'This resource is not active');
  }

  return lockedResource;
};

const assertWindowIsValid = (
  resource: BookingResource,
  input: Pick<BookingWindowInput, 'start' | 'end'>,
  now: Date,
): void => {
  const error = validateBookingWindow(resource, input.start, input.end, now);

  if (error) {
    throwWindowError(error);
  }
};

export const createBooking = async (
  userId: string,
  input: BookingWindowInput,
) => {
  const session = await mongoose.startSession();

  try {
    const booking = await session.withTransaction(async () => {
      const resource = await Resource.findById(input.resourceId)
        .session(session)
        .exec();

      if (!resource) {
        throw notFound('Resource was not found');
      }

      assertWindowIsValid(resource, input, new Date());
      const lockedResource = await findAndLockResource(
        input.resourceId,
        session,
      );
      const existingBooking = await Booking.findOne({
        resourceId: lockedResource._id,
        status: 'CONFIRMED',
        start: { $lt: input.end },
        end: { $gt: input.start },
      })
        .session(session)
        .exec();

      if (existingBooking) {
        throw new AppError(
          409,
          'BOOKING_CONFLICT',
          'The requested time conflicts with a confirmed booking',
          {
            conflictingStart: existingBooking.start,
            conflictingEnd: existingBooking.end,
            canJoinWaitlist: true,
          },
        );
      }

      const newBooking = new Booking({
        resourceId: lockedResource._id,
        userId: new Types.ObjectId(userId),
        start: input.start,
        end: input.end,
        status: 'CONFIRMED',
      });

      await newBooking.save({ session });
      return newBooking;
    });

    if (!booking) {
      throw new Error('Booking transaction completed without a result');
    }

    return booking;
  } finally {
    await session.endSession();
  }
};

export interface BookingActor {
  id: string;
  role: UserRole;
}

const findEarliestPromotableEntry = async (
  resource: HydratedDocument<ResourceRecord>,
  now: Date,
  session: mongoose.ClientSession,
) => {
  if (!resource.isActive) {
    return null;
  }

  const entries = await WaitlistEntry.find({
    resourceId: resource._id,
    start: { $gt: now },
  })
    .sort({ createdAt: 1, _id: 1 })
    .session(session)
    .exec();

  for (const entry of entries) {
    if (validateBookingWindow(resource, entry.start, entry.end, now)) {
      continue;
    }

    const overlappingBooking = await Booking.findOne({
      resourceId: resource._id,
      status: 'CONFIRMED',
      start: { $lt: entry.end },
      end: { $gt: entry.start },
    })
      .session(session)
      .exec();

    if (!overlappingBooking) {
      return entry;
    }
  }

  return null;
};

export const cancelBooking = async (actor: BookingActor, bookingId: string) => {
  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const booking = await Booking.findById(bookingId).session(session).exec();

      if (!booking) {
        throw notFound('Booking was not found');
      }

      if (actor.role !== 'admin' && booking.userId.toString() !== actor.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          "You cannot cancel another user's booking",
        );
      }

      if (booking.status === 'CANCELLED') {
        throw new AppError(
          409,
          'ALREADY_CANCELLED',
          'Booking is already cancelled',
        );
      }

      const now = new Date();

      if (booking.start.getTime() <= now.getTime()) {
        throw new AppError(
          422,
          'BOOKING_IN_PAST',
          'Past bookings cannot be cancelled',
        );
      }

      const resource = await Resource.findById(booking.resourceId)
        .session(session)
        .exec();

      if (!resource) {
        throw notFound('Resource was not found');
      }

      // This write serializes cancellation and promotion with bookings on this resource.
      const lockedResource = await Resource.findByIdAndUpdate(
        resource._id,
        { $inc: { version: 1 } },
        { new: true, session },
      ).exec();

      if (!lockedResource) {
        throw notFound('Resource was not found');
      }

      const cancelled = await Booking.findOneAndUpdate(
        { _id: booking._id, status: 'CONFIRMED' },
        { $set: { status: 'CANCELLED', cancelledAt: now } },
        { new: true, session },
      ).exec();

      if (!cancelled) {
        throw new AppError(
          409,
          'ALREADY_CANCELLED',
          'Booking is already cancelled',
        );
      }

      let promoted: HydratedDocument<BookingRecord> | null = null;
      const entry = await findEarliestPromotableEntry(
        lockedResource,
        now,
        session,
      );

      if (entry) {
        const promotedBooking = new Booking({
          resourceId: lockedResource._id,
          userId: entry.userId,
          start: entry.start,
          end: entry.end,
          status: 'CONFIRMED',
        });

        await promotedBooking.save({ session });
        await WaitlistEntry.deleteOne({ _id: entry._id }).session(session);
        promoted = promotedBooking;
      }

      return { cancelled, promoted };
    });

    if (!result) {
      throw new Error('Cancellation transaction completed without a result');
    }

    return result;
  } finally {
    await session.endSession();
  }
};

export const getMyBookings = async (userId: string, query: MyBookingsQuery) => {
  const filter: { userId: Types.ObjectId; status?: BookingStatus } = {
    userId: new Types.ObjectId(userId),
    ...(query.status ? { status: query.status } : {}),
  };

  return Booking.find(filter).sort({ start: -1 }).exec();
};

export const getAllBookings = async (query: AdminBookingsQuery) => {
  const filter: {
    resourceId?: string;
    start?: { $lt: Date };
    end?: { $gt: Date };
  } = {};

  if (query.resourceId) {
    filter.resourceId = query.resourceId;
  }

  if (query.date) {
    const { start, end } = getUtcDayBounds(query.date);
    filter.start = { $lt: end };
    filter.end = { $gt: start };
  }

  return Booking.find(filter).sort({ start: -1 }).exec();
};

export const isBookingConflict = async (
  resourceId: string,
  start: Date,
  end: Date,
  session?: mongoose.ClientSession,
): Promise<boolean> => {
  let query = Booking.exists({
    resourceId,
    status: 'CONFIRMED',
    start: { $lt: end },
    end: { $gt: start },
  });

  if (session) {
    query = query.session(session);
  }

  return (await query.exec()) !== null;
};
