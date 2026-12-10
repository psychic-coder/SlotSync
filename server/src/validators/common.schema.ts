import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, 'Invalid id');

export const utcDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, 'Date must be a valid calendar date');

export const utcDateTimeSchema = z
  .string()
  .datetime()
  .transform((value) => new Date(value));
