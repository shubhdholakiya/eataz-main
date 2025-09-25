import type { Express } from 'express';

type DeploymentEnv = 'dev' | 'staging' | 'prod';

const normalizeEnv = (value?: string | null): DeploymentEnv => {
  if (!value) {
    return 'dev';
  }

  const lower = value.toLowerCase();

  if (lower.startsWith('prod')) {
    return 'prod';
  }

  if (lower.startsWith('stag')) {
    return 'staging';
  }

  return 'dev';
};

export const registerHealthRoutes = (app: Express): void => {
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      time: new Date().toISOString(),
      env: normalizeEnv(process.env.APP_ENV ?? process.env.NODE_ENV ?? undefined),
    });
  });
};
