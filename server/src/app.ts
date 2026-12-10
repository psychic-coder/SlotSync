import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { authRouter } from './routes/auth.routes';
import { bookingRouter } from './routes/booking.routes';
import { healthRouter } from './routes/health.routes';
import { resourceRouter } from './routes/resource.routes';
import { waitlistRouter } from './routes/waitlist.routes';

export const app = express();

if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
app.use(mongoSanitize());
app.use('/api/health', healthRouter);
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (_request, response) => {
      response.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many authentication requests; try again later',
          details: {},
        },
      });
    },
  }),
  authRouter,
);
app.use('/api/resources', resourceRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/waitlist', waitlistRouter);
app.use(notFound);
app.use(errorHandler);
