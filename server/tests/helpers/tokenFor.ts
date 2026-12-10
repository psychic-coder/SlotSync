import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env';
import type { TestUser } from './createUser';

export const tokenFor = (user: Pick<TestUser, 'id' | 'role'>): string =>
  jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: 3600,
  });
