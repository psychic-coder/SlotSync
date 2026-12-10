import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import request from 'supertest';
import { z } from 'zod';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { errorHandler } from '../src/middleware/errorHandler';
import { validate } from '../src/middleware/validate';

describe('backend middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });

  afterAll(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
      return;
    }

    process.env.NODE_ENV = originalNodeEnv;
  });

  it('returns the standard error shape for unknown routes', async () => {
    const response = await request(app).get('/api/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/unknown was not found',
        details: {},
      },
    });
  });

  it('validates and replaces request bodies with parsed values', async () => {
    const validationApp = express();
    validationApp.use(express.json());
    validationApp.post(
      '/',
      validate({ body: z.object({ count: z.coerce.number().int() }) }),
      (request, response) => {
        response.json(request.body);
      },
    );
    validationApp.use(errorHandler);

    const response = await request(validationApp)
      .post('/')
      .send({ count: '15' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ count: 15 });
  });

  it('maps Zod validation errors to 422 responses', async () => {
    const validationApp = express();
    validationApp.use(express.json());
    validationApp.post(
      '/',
      validate({ body: z.object({ count: z.coerce.number().int() }) }),
      (_request, response) => {
        response.sendStatus(204);
      },
    );
    validationApp.use(errorHandler);

    const response = await request(validationApp)
      .post('/')
      .send({ count: 'x' });

    expect(response.status).toBe(422);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).not.toHaveProperty('stack');
  });

  it('sets security headers and does not reflect an untrusted CORS origin', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    const rejected = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example');

    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      env.CLIENT_ORIGIN,
    );
    expect(rejected.headers['access-control-allow-origin']).toBe(
      env.CLIENT_ORIGIN,
    );
  });

  it('sanitizes MongoDB operator and dotted keys before route handlers', async () => {
    const sanitizeApp = express();
    sanitizeApp.use(express.json(), mongoSanitize());
    sanitizeApp.post('/', (request, response) => {
      response.json(request.body);
    });

    const response = await request(sanitizeApp)
      .post('/')
      .send({
        $where: 'this.passwordHash',
        'profile.email': 'member@example.com',
        nested: { $gt: '' },
      });

    const serializedBody = JSON.stringify(response.body);
    expect(serializedBody).not.toContain('$where');
    expect(serializedBody).not.toContain('$gt');
    expect(serializedBody).not.toContain('profile.email');
  });

  it('rejects JSON request bodies larger than 1 MB', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'x'.repeat(1024 * 1024 + 1) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(response.body.error.details.limit).toBe(1024 * 1024);
  });

  it('limits authentication requests to 20 per 15 minutes', async () => {
    const nodeEnvBeforeTest = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    try {
      const statuses: number[] = [];
      let finalErrorCode: string | undefined;
      for (let requestNumber = 0; requestNumber < 21; requestNumber += 1) {
        const response = await request(app).get('/api/auth/unknown');
        statuses.push(response.status);
        if (requestNumber === 20) {
          finalErrorCode = response.body.error.code;
        }
      }

      expect(statuses.slice(0, 20).every((status) => status === 404)).toBe(
        true,
      );
      expect(statuses[20]).toBe(429);
      expect(finalErrorCode).toBe('RATE_LIMIT_EXCEEDED');
    } finally {
      if (nodeEnvBeforeTest === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = nodeEnvBeforeTest;
      }
    }
  });
});
