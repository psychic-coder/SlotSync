import 'dotenv/config';
import { app } from './app';
import { connectDatabase } from './config/database';

const port = Number(process.env.PORT ?? 4000);

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();
  } catch (error) {
    console.error('MongoDB connection failed:', error);
  }

  app.listen(port, () => {
    console.log(`SlotSync API listening on port ${port}`);
  });
};

void startServer();
