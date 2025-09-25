import type { Express } from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const OPENAPI_PATH = resolve(process.cwd(), 'docs', 'openapi.json');

export const registerDocsRoutes = (app: Express): void => {
  app.get('/api/docs', (_req, res) => {
    if (existsSync(OPENAPI_PATH)) {
      res.sendFile(OPENAPI_PATH);
      return;
    }

    res.json({
      ok: false,
      message: 'OpenAPI document not found. Add docs/openapi.json to serve API docs.',
    });
  });
};
