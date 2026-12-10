import request from 'supertest';
import { app } from '../src/app';

describe('GET /api/health', () => {
  it('returns the service and database status', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        db: expect.stringMatching(/^(connected|disconnected)$/),
      },
    });
  });
});
