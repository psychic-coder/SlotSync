import mongoose from 'mongoose';
import { logger } from '../utils/logger';

mongoose.connection.on('connected', () => {
  logger.info('MongoDB connected');
});

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
});

mongoose.connection.on('error', (error: Error) => {
  logger.error('MongoDB connection error', {
    message: error.message,
  });
});

export const connectDatabase = async (uri: string): Promise<void> => {
  await mongoose.connect(uri);
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
};
