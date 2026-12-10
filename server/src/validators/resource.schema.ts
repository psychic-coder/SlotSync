import { z } from 'zod';
import { objectIdSchema, utcDateSchema } from './common.schema';

const resourceTypeSchema = z.enum(['ROOM', 'LAB', 'EQUIPMENT']);

const resourceFields = {
  name: z.string().trim().min(2).max(100),
  type: resourceTypeSchema,
  capacity: z.number().int().min(1),
  openHour: z.number().int().min(0).max(23),
  closeHour: z.number().int().min(1).max(24),
  maxDurationMins: z.number().int().min(15).max(480).multipleOf(15),
  isActive: z.boolean(),
};

export const resourceSettingsSchema = z
  .object({
    openHour: resourceFields.openHour,
    closeHour: resourceFields.closeHour,
    maxDurationMins: resourceFields.maxDurationMins,
  })
  .superRefine((settings, context) => {
    if (settings.closeHour <= settings.openHour) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['closeHour'],
        message: 'closeHour must be greater than openHour',
      });
    }
  });

export const createResourceSchema = z
  .object({
    name: resourceFields.name,
    type: resourceFields.type,
    capacity: resourceFields.capacity,
    openHour: resourceFields.openHour,
    closeHour: resourceFields.closeHour,
    maxDurationMins: resourceFields.maxDurationMins,
  })
  .superRefine((resource, context) => {
    if (resource.closeHour <= resource.openHour) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['closeHour'],
        message: 'closeHour must be greater than openHour',
      });
    }
  });

export const updateResourceSchema = z
  .object({
    name: resourceFields.name.optional(),
    type: resourceFields.type.optional(),
    capacity: resourceFields.capacity.optional(),
    openHour: resourceFields.openHour.optional(),
    closeHour: resourceFields.closeHour.optional(),
    maxDurationMins: resourceFields.maxDurationMins.optional(),
    isActive: resourceFields.isActive.optional(),
  })
  .refine((resource) => Object.keys(resource).length > 0, {
    message: 'At least one resource field must be provided',
  });

export const resourceIdParamsSchema = z.object({ id: objectIdSchema });

export const resourceIdSchema = objectIdSchema;

export const availabilityQuerySchema = z.object({ date: utcDateSchema });

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type CreateResourceInput = z.infer<typeof createResourceSchema>;
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;
