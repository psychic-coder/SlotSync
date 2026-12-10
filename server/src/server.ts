import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/db';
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

  const server = app.listen(env.PORT, () => {
    logger.info('SlotSync API listening', { port: env.PORT });
  });

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Graceful shutdown started', { signal });

    server.close((serverError) => {
      if (serverError) {
        logger.error('HTTP server shutdown failed', {
          message: serverError.message,
        });
        process.exitCode = 1;
      }

      void disconnectDatabase()
        .then(() => logger.info('Graceful shutdown complete'))
        .catch((error: unknown) => {
          logger.error('Database shutdown failed', {
            message: error instanceof Error ? error.message : String(error),
          });
          process.exitCode = 1;
        });
    });
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
};

void startServer();
