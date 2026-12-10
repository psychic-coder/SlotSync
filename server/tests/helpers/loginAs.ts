import request from 'supertest';
import { app } from '../../src/app';
import type { UserRole } from '../../src/models/User';
import { createUser, type TestUser } from './createUser';

export const loginAs = async (
  role: UserRole = 'member',
  existingUser?: TestUser,
): Promise<string> => {
  const user = existingUser ?? (await createUser(role));

  if (user.role !== role) {
    throw new Error(`Expected a ${role} test user`);
  }

  const response = await request(app).post('/api/auth/login').send({
    email: user.email,
    password: user.password,
  });
  const token: unknown = response.body?.data?.token;

  if (response.status !== 200 || typeof token !== 'string') {
    throw new Error(`Could not log in test ${role}: HTTP ${response.status}`);
  }

  return token;
};
