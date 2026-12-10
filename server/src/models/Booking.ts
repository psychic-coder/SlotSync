import { model, Schema, Types } from 'mongoose';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  resourceId: Types.ObjectId;
  userId: Types.ObjectId;
  start: Date;
  end: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<BookingRecord>(
  {
    resourceId: {
      type: Schema.Types.ObjectId,
      ref: 'Resource',
      required: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED'],
      required: true,
      default: 'CONFIRMED',
    },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

bookingSchema.index(
  { resourceId: 1, status: 1, start: 1, end: 1 },
  { name: 'resource_status_interval' },
);
bookingSchema.index({ userId: 1, start: -1 }, { name: 'user_recent_bookings' });

export const Booking = model<BookingRecord>('Booking', bookingSchema);
