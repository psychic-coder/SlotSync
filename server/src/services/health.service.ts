import mongoose from 'mongoose';

export type DatabaseStatus = 'connected' | 'disconnected';

export const getDatabaseStatus = (): DatabaseStatus =>
  mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
