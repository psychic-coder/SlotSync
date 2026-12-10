import { Booking } from '../models/Booking';
import type { UserRole } from '../models/User';
import { getResourceById } from './resource.service';
import { getUtcDayBounds } from '../utils/utcDate';

export interface AvailabilityInterval {
  start: Date;
  end: Date;
}

const getFreeIntervals = (
  operatingWindow: AvailabilityInterval,
  bookings: AvailabilityInterval[],
): AvailabilityInterval[] => {
  const freeIntervals: AvailabilityInterval[] = [];
  let cursor = operatingWindow.start.getTime();
  const windowEnd = operatingWindow.end.getTime();

  for (const booking of bookings) {
    if (
      booking.end.getTime() <= operatingWindow.start.getTime() ||
      booking.start.getTime() >= windowEnd
    ) {
      continue;
    }

    const occupiedStart = Math.max(
      booking.start.getTime(),
      operatingWindow.start.getTime(),
    );
    const occupiedEnd = Math.min(booking.end.getTime(), windowEnd);

    if (occupiedEnd <= cursor) {
      continue;
    }

    if (occupiedStart > cursor) {
      freeIntervals.push({
        start: new Date(cursor),
        end: new Date(occupiedStart),
      });
    }

    cursor = Math.max(cursor, occupiedEnd);
  }

  if (cursor < windowEnd) {
    freeIntervals.push({
      start: new Date(cursor),
      end: new Date(windowEnd),
    });
  }

  return freeIntervals;
};

export const getResourceAvailability = async (
  resourceId: string,
  date: string,
  userId: string,
  role: UserRole,
) => {
  const resource = await getResourceById(resourceId, role);
  const day = getUtcDayBounds(date);
  const operatingWindow = {
    start: new Date(day.start.getTime() + resource.openHour * 60 * 60 * 1000),
    end: new Date(day.start.getTime() + resource.closeHour * 60 * 60 * 1000),
  };
  const bookings = await Booking.find({
    resourceId,
    status: 'CONFIRMED',
    start: { $lt: day.end },
    end: { $gt: day.start },
  })
    .sort({ start: 1 })
    .exec();
  const intervals = bookings.map(({ start, end }) => ({ start, end }));

  return {
    resourceId,
    date,
    operatingWindow,
    bookings: bookings.map((booking) => ({
      start: booking.start,
      end: booking.end,
      isMine: booking.userId.toString() === userId,
    })),
    freeIntervals: getFreeIntervals(operatingWindow, intervals),
  };
};
