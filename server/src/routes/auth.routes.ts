import { Router } from 'express';
import {
  getMeController,
  loginController,
  registerController,
} from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth.schema';

export const authRouter = Router();

authRouter.post(
  '/register',
  validate({ body: registerSchema }),
  registerController,
);
authRouter.post('/login', validate({ body: loginSchema }), loginController);
authRouter.get('/me', requireAuth, getMeController);
