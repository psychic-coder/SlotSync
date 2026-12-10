import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { errorHandler } from '../src/middleware/errorHandler';
import { requireAuth, requireRole } from '../src/middleware/auth';
import { User } from '../src/models/User';

describe('authentication routes', () => {
  it('registers members and never returns their password hash', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Taylor Member',
      email: 'Taylor@Example.com',
      password: 'Passphrase123',
      role: 'admin',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Taylor Member',
      email: 'taylor@example.com',
      role: 'member',
    });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');

    const storedUser = await User.findOne({ email: 'taylor@example.com' })
      .select('+passwordHash')
      .exec();
    expect(storedUser?.passwordHash).not.toBe('Passphrase123');
  });

  it('rejects duplicate email addresses with EMAIL_TAKEN', async () => {
    const registration = {
      name: 'Taylor Member',
      email: 'taylor@example.com',
      password: 'Passphrase123',
    };

    await request(app).post('/api/auth/register').send(registration);
    const response = await request(app)
      .post('/api/auth/register')
      .send(registration);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects weak passwords during registration', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Taylor Member',
      email: 'weak@example.com',
      password: 'short',
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in successfully and returns a token and public user', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Taylor Member',
      email: 'login@example.com',
      password: 'Passphrase123',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'LOGIN@example.com',
      password: 'Passphrase123',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user.email).toBe('login@example.com');
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('uses the same credential error for unknown email and wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Taylor Member',
      email: 'taylor@example.com',
      password: 'Passphrase123',
    });

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: 'Passphrase123',
    });
    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: 'taylor@example.com',
      password: 'WrongPass123',
    });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toEqual(wrongPassword.body.error);
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns the authenticated user and denies missing or insufficient access', async () => {
    const registration = await request(app).post('/api/auth/register').send({
      name: 'Taylor Member',
      email: 'taylor@example.com',
      password: 'Passphrase123',
    });
    const token = registration.body.data.token as string;
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('taylor@example.com');
    expect(me.body.data.user).not.toHaveProperty('passwordHash');

    const unauthenticated = await request(app).get('/api/auth/me');
    expect(unauthenticated.status).toBe(401);

    const deletedUserToken = jwt.sign({ role: 'member' }, env.JWT_SECRET, {
      subject: '507f1f77bcf86cd799439011',
      expiresIn: '1h',
    });
    const deletedUser = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${deletedUserToken}`);
    expect(deletedUser.status).toBe(401);

    const roleApp = express();
    roleApp.get(
      '/admin',
      requireAuth,
      requireRole('admin'),
      (_request, response) => {
        response.sendStatus(204);
      },
    );
    roleApp.use(errorHandler);

    const forbiddenResponse = await request(roleApp)
      .get('/admin')
      .set('Authorization', `Bearer ${token}`);
    expect(forbiddenResponse.status).toBe(403);
    expect(forbiddenResponse.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects invalid and expired Bearer tokens', async () => {
    const expiredToken = jwt.sign({ role: 'member' }, env.JWT_SECRET, {
      subject: '507f1f77bcf86cd799439011',
      expiresIn: -1,
    });

    const invalidResponse = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token');
    const expiredResponse = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(invalidResponse.status).toBe(401);
    expect(expiredResponse.status).toBe(401);
  });
});
