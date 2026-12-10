import mongoose, { Types } from 'mongoose';
import { Resource } from '../models/Resource';
import { User } from '../models/User';
import { WaitlistEntry } from '../models/WaitlistEntry';
import { AppError, notFound } from '../utils/AppError';
import {
  findAndLockResource,
  isBookingConflict,
  validateBookingWindow,
} from './booking.service';
import type { JoinWaitlistInput } from '../validators/waitlist.schema';

const isDuplicateKeyError = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 11000;

const throwDuplicateWaitlistError = (): never => {
  throw new AppError(
    409,
    'ALREADY_WAITLISTED',
    'You are already waitlisted for this resource and time',
  );
};

export const joinWaitlist = async (
  userId: string,
  input: JoinWaitlistInput,
) => {
  const userExists = await User.exists({ _id: userId }).exec();

  if (!userExists) {
    throw notFound('User was not found');
  }

  const session = await mongoose.startSession();

  try {
    try {
      const entry = await session.withTransaction(async () => {
        const resource = await Resource.findById(input.resourceId)
          .session(session)
          .exec();

        if (!resource) {
          throw notFound('Resource was not found');
        }

        const validationError = validateBookingWindow(
          resource,
          input.start,
          input.end,
          new Date(),
        );

        if (validationError) {
          const statusCode =
            validationError.code === 'RESOURCE_INACTIVE' ? 409 : 422;
          throw new AppError(
            statusCode,
            validationError.code,
            validationError.message,
          );
        }

        const lockedResource = await findAndLockResource(
          input.resourceId,
          session,
        );
        const hasConflict = await isBookingConflict(
          input.resourceId,
          input.start,
          input.end,
          session,
        );

        if (!hasConflict) {
          throw new AppError(
            422,
            'SLOT_AVAILABLE',
            'This time is available; create a booking instead',
          );
        }

        const waitlistEntry = new WaitlistEntry({
          resourceId: lockedResource._id,
          userId: new Types.ObjectId(userId),
          start: input.start,
          end: input.end,
        });

        await waitlistEntry.save({ session });
        return waitlistEntry;
      });

      if (!entry) {
        throw new Error('Waitlist transaction completed without a result');
      }

      return entry;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throwDuplicateWaitlistError();
      }

      throw error;
    }
  } finally {
    await session.endSession();
  }
};

export const getMyWaitlistEntries = async (userId: string) =>
  WaitlistEntry.find({ userId }).sort({ createdAt: 1, _id: 1 }).exec();

export const leaveWaitlist = async (userId: string, entryId: string) => {
  const session = await mongoose.startSession();

  try {
    const entry = await session.withTransaction(async () => {
      const waitlistEntry = await WaitlistEntry.findOne({
        _id: entryId,
        userId,
      })
        .session(session)
        .exec();

      if (!waitlistEntry) {
        throw notFound('Waitlist entry was not found');
      }

      const resource = await Resource.findByIdAndUpdate(
        waitlistEntry.resourceId,
        { $inc: { version: 1 } },
        { new: true, session },
      ).exec();

      if (!resource) {
        throw notFound('Resource was not found');
      }

      await WaitlistEntry.deleteOne({ _id: waitlistEntry._id }).session(
        session,
      );
      return waitlistEntry;
    });

    if (!entry) {
      throw new Error(
        'Waitlist removal transaction completed without a result',
      );
    }

    return entry;
  } finally {
    await session.endSession();
  }
};
