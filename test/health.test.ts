import request from 'supertest';

import { createApp } from '@/server/app';

describe('GET /api/health', () => {
  const originalAppEnv = process.env.APP_ENV;

  afterEach(() => {
    if (typeof originalAppEnv === 'undefined') {
      delete process.env.APP_ENV;
    } else {
      process.env.APP_ENV = originalAppEnv;
    }
  });

  it('returns status and environment details', async () => {
    process.env.APP_ENV = 'staging';

    const app = createApp();
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        ok: true,
        env: 'staging',
      }),
    );

    expect(typeof response.body.time).toBe('string');
    expect(new Date(response.body.time).toString()).not.toBe('Invalid Date');
  });
});
