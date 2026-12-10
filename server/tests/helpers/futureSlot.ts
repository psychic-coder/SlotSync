const slotLengthMs = 15 * 60 * 1000;
const dayLengthMs = 24 * 60 * 60 * 1000;
const openingHour = 8;
const closingHour = 20;

export interface FutureSlot {
  start: Date;
  end: Date;
}

export const futureSlot = (
  hoursFromNow = 24,
  durationMins = 60,
): FutureSlot => {
  if (
    !Number.isFinite(hoursFromNow) ||
    hoursFromNow < 0 ||
    !Number.isInteger(durationMins) ||
    durationMins <= 0 ||
    durationMins > (closingHour - openingHour) * 60
  ) {
    throw new RangeError('Slot duration and lead time are outside test bounds');
  }

  const now = Date.now();
  let startTime =
    Math.ceil((now + hoursFromNow * 60 * 60 * 1000) / slotLengthMs) *
    slotLengthMs;
  const start = new Date(startTime);
  let openTime = Date.UTC(
    start.getUTCFullYear(),
    start.getUTCMonth(),
    start.getUTCDate(),
    openingHour,
  );
  let closeTime = Date.UTC(
    start.getUTCFullYear(),
    start.getUTCMonth(),
    start.getUTCDate(),
    closingHour,
  );

  if (startTime < openTime) {
    startTime = openTime;
  }

  if (startTime + durationMins * 60 * 1000 > closeTime) {
    openTime += dayLengthMs;
    closeTime += dayLengthMs;
    startTime = openTime;
  }

  if (startTime <= now || startTime + durationMins * 60 * 1000 > closeTime) {
    throw new RangeError('Could not construct a valid future test slot');
  }

  return {
    start: new Date(startTime),
    end: new Date(startTime + durationMins * 60 * 1000),
  };
};
