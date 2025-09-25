import request from 'supertest';

import { createApp } from '@/server/app';

describe('CORS preflight', () => {
  it('allows localhost origins and credentials', async () => {
    const app = createApp();

    const response = await request(app)
      .options('/api/auth/sync')
      .set('Origin', 'http://localhost:8080')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect([200, 204]).toContain(response.statusCode);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:8080');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });
});
