import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { app } from '../src/app';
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
});
