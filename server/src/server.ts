import { env } from './config/env';
import { connectDatabase } from './config/db';
import { app } from './app';
import { logger } from './utils/logger';

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase(env.MONGODB_URI);
  } catch (error) {
    logger.error('Initial MongoDB connection failed', {
      message: error instanceof Error ? error.message : String(error),
    });
  }

  app.listen(env.PORT, () => {
    logger.info('SlotSync API listening', { port: env.PORT });
  });
};

void startServer();
