import type { Express } from 'express';

import { registerLoginRoute } from './login';
import { registerLogoutRoute } from './logout';
import { registerResolveTenantRoute } from './resolveTenant';
import { registerSessionRoute } from './session';
import { registerAuthSyncRoute } from './sync';

export const registerAuthRoutes = (app: Express): void => {
  registerLoginRoute(app);
  registerLogoutRoute(app);
  registerResolveTenantRoute(app);
  registerSessionRoute(app);
  registerAuthSyncRoute(app);
};
