import { Router } from 'express';
import {
  getMyWaitlistController,
  joinWaitlistController,
  leaveWaitlistController,
} from '../controllers/waitlist.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  joinWaitlistSchema,
  waitlistIdParamsSchema,
} from '../validators/waitlist.schema';

export const waitlistRouter = Router();

waitlistRouter.post(
  '/',
  requireAuth,
  validate({ body: joinWaitlistSchema }),
  joinWaitlistController,
);
waitlistRouter.get('/me', requireAuth, getMyWaitlistController);
waitlistRouter.delete(
  '/:id',
  requireAuth,
  validate({ params: waitlistIdParamsSchema }),
  leaveWaitlistController,
);
