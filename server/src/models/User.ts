import { model, Schema } from 'mongoose';

export type UserRole = 'admin' | 'member';

export interface UserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserRecord>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'member'], required: true },
  },
  { timestamps: true },
);

export const User = model<UserRecord>('User', userSchema);
