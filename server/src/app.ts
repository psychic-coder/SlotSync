import cors from 'cors';
import express from 'express';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { authRouter } from './routes/auth.routes';
import { bookingRouter } from './routes/booking.routes';
import { healthRouter } from './routes/health.routes';
import { resourceRouter } from './routes/resource.routes';
import { waitlistRouter } from './routes/waitlist.routes';

export const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  }),
);
app.use(express.json());
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/resources', resourceRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/waitlist', waitlistRouter);
app.use(notFound);
app.use(errorHandler);
