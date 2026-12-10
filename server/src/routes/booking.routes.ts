import { Router } from 'express';
import {
  cancelBookingController,
  createBookingController,
  getAllBookingsController,
  getMyBookingsController,
} from '../controllers/booking.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  adminBookingsQuerySchema,
  bookingIdParamsSchema,
  bookingWindowSchema,
  myBookingsQuerySchema,
} from '../validators/booking.schema';

export const bookingRouter = Router();

bookingRouter.post(
  '/',
  requireAuth,
  validate({ body: bookingWindowSchema }),
  createBookingController,
);
bookingRouter.get(
  '/me',
  requireAuth,
  validate({ query: myBookingsQuerySchema }),
  getMyBookingsController,
);
bookingRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ query: adminBookingsQuerySchema }),
  getAllBookingsController,
);
bookingRouter.delete(
  '/:id',
  requireAuth,
  validate({ params: bookingIdParamsSchema }),
  cancelBookingController,
);
