import request from 'supertest';

import { createApp } from '@/server/app';
import { closeDb } from '@/server/db';

describe('Auth session flow', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.EATAZ_DB_PATH = ':memory:';
  });

  beforeEach(() => {
    closeDb();
  });

  it('signup -> login -> logout cycle maintains session state', async () => {
    const app = createApp();
    const agent = request.agent(app);

    const signupResponse = await agent.post('/api/onboarding/signup').send({
      email: 'owner@example.com',
      password: 'StrongPass!1',
      restaurantName: 'QR Test Kitchen',
      subdomain: 'qr-test',
      tz: 'America/Los_Angeles',
    });

    expect(signupResponse.status).toBe(201);
    expect(signupResponse.body).toMatchObject({
      ok: true,
      tenant: expect.objectContaining({ id: expect.any(String), subdomain: 'qr-test' }),
      location: expect.objectContaining({ id: expect.any(String) }),
      user: expect.objectContaining({ id: expect.any(String), email: 'owner@example.com' }),
      checklist: expect.objectContaining({
        next: expect.arrayContaining(['scan a QR', 'place an order']),
        tables: expect.arrayContaining([
          expect.objectContaining({
            id: expect.any(String),
            qrCodeSlug: expect.stringContaining('qr-test-table-'),
            deepLink: expect.stringContaining('/r/qr-test/table/'),
          }),
        ]),
      }),
    });

    const postSignupSession = await agent.get('/api/session');
    expect(postSignupSession.status).toBe(200);
    expect(postSignupSession.body).toMatchObject({
      ok: true,
      session: {
        authenticated: true,
        state: 'OK',
        tenant: { slug: 'qr-test' },
        user: { email: 'owner@example.com', role: 'owner' },
      },
    });

    const logoutResponse = await agent.post('/api/auth/logout');
    expect(logoutResponse.status).toBe(200);

    const sessionAfterLogout = await agent.get('/api/session');
    expect(sessionAfterLogout.status).toBe(401);
    expect(sessionAfterLogout.body).toMatchObject({
      ok: false,
      session: {
        authenticated: false,
        state: 'UNAUTHENTICATED',
      },
    });

    const loginResponse = await agent.post('/api/auth/login').send({
      email: 'owner@example.com',
      password: 'StrongPass!1',
    });
    expect(loginResponse.status).toBe(200);

    const sessionAfterLogin = await agent.get('/api/session');
    expect(sessionAfterLogin.status).toBe(200);
    expect(sessionAfterLogin.body).toMatchObject({
      ok: true,
      session: {
        authenticated: true,
        state: 'OK',
        tenant: { slug: 'qr-test' },
      },
    });

    const resolveTenant = await agent
      .get('/api/auth/resolve-tenant')
      .query({ slug: 'qr-test' });
    expect(resolveTenant.status).toBe(200);
    expect(resolveTenant.body).toMatchObject({ ok: true, tenant: { slug: 'qr-test' } });
  });
});
