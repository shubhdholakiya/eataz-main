import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';

import { useCors } from './cors';
import { registerDocsRoutes } from './routes/docs';
import { registerHealthRoutes } from './routes/health';
import { registerAuthRoutes } from './routes/auth';
import { registerOnboardingRoutes } from './routes/onboarding';
import { registerTableRoutes } from './routes/tables';
import { registerOrderRoutes } from './routes/orders';
import { registerPaymentsRoutes } from './routes/payments';
import { registerMenuRoutes } from './routes/menu';
import { registerStaffRoutes } from './routes/staff';

export const createApp = (): Express => {
  const app = express();

  app.set('trust proxy', true);

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  useCors(app);

  app.use((req, res, next) => {
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  registerHealthRoutes(app);
  registerDocsRoutes(app);
  registerAuthRoutes(app);
  registerOnboardingRoutes(app);
  registerTableRoutes(app);
  registerOrderRoutes(app);
  registerPaymentsRoutes(app);
  registerMenuRoutes(app);
  registerStaffRoutes(app);

  return app;
};



