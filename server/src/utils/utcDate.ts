export interface UtcDayBounds {
  start: Date;
  end: Date;
}

export const getUtcDayBounds = (date: string): UtcDayBounds => {
  const start = new Date(`${date}T00:00:00.000Z`);

  return {
    start,
    end: new Date(start.getTime() + 24 * 60 * 60 * 1000),
  };
};
