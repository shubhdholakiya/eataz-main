import type { Express } from 'express';

import { clearSessionCookie } from './utils';

export const registerLogoutRoute = (app: Express): void => {
  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });
};
