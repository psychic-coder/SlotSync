import { z } from 'zod';
import { utcDateSchema, utcDateTimeSchema } from './common.schema';
import { resourceIdSchema } from './resource.schema';

export const bookingWindowSchema = z.object({
  resourceId: resourceIdSchema,
  start: utcDateTimeSchema,
  end: utcDateTimeSchema,
});

export const bookingIdParamsSchema = z.object({
  id: resourceIdSchema,
});

export const myBookingsQuerySchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
});

export const adminBookingsQuerySchema = z.object({
  resourceId: resourceIdSchema.optional(),
  date: utcDateSchema.optional(),
});

export type BookingWindowInput = z.infer<typeof bookingWindowSchema>;
export type MyBookingsQuery = z.infer<typeof myBookingsQuerySchema>;
export type AdminBookingsQuery = z.infer<typeof adminBookingsQuerySchema>;
