import { z } from 'zod';
import { bookingWindowSchema } from './booking.schema';
import { resourceIdSchema } from './resource.schema';

export const joinWaitlistSchema = bookingWindowSchema;

export const waitlistIdParamsSchema = z.object({
  id: resourceIdSchema,
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
