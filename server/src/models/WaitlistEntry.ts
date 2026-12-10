import { model, Schema, Types } from 'mongoose';

export interface WaitlistEntryRecord {
  resourceId: Types.ObjectId;
  userId: Types.ObjectId;
  start: Date;
  end: Date;
  createdAt: Date;
}

const waitlistEntrySchema = new Schema<WaitlistEntryRecord>(
  {
    resourceId: {
      type: Schema.Types.ObjectId,
      ref: 'Resource',
      required: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

waitlistEntrySchema.index(
  { resourceId: 1, createdAt: 1 },
  { name: 'resource_waitlist_fifo' },
);
waitlistEntrySchema.index(
  { userId: 1, createdAt: 1 },
  { name: 'user_waitlist_fifo' },
);
waitlistEntrySchema.index(
  { resourceId: 1, userId: 1, start: 1, end: 1 },
  { unique: true, name: 'unique_resource_user_interval' },
);

export const WaitlistEntry = model<WaitlistEntryRecord>(
  'WaitlistEntry',
  waitlistEntrySchema,
);
