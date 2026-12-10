import { model, Schema } from 'mongoose';

export type ResourceType = 'ROOM' | 'LAB' | 'EQUIPMENT';

export interface ResourceRecord {
  name: string;
  type: ResourceType;
  capacity: number;
  openHour: number;
  closeHour: number;
  maxDurationMins: number;
  isActive: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const resourceSchema = new Schema<ResourceRecord>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    type: {
      type: String,
      enum: ['ROOM', 'LAB', 'EQUIPMENT'],
      required: true,
    },
    capacity: { type: Number, required: true },
    openHour: { type: Number, required: true },
    closeHour: { type: Number, required: true },
    maxDurationMins: { type: Number, required: true },
    isActive: { type: Boolean, required: true, default: true },
    version: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export const Resource = model<ResourceRecord>('Resource', resourceSchema);
