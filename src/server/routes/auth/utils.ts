import type { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export const SESSION_COOKIE_NAME = 'eataz_session';

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_SECRET = process.env.AUTH_SECRET ?? 'dev-secret';

export interface SessionTokenPayload {
  userId: string;
  tenantId: string;
  exp?: number;
  iat?: number;
}

const isProduction = () => (process.env.NODE_ENV ?? '').toLowerCase() === 'production';

const buildCookieOptions = (overrides: Partial<CookieOptions> = {}): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction(),
  path: '/',
  ...overrides,
});

export const createSessionToken = (payload: SessionTokenPayload): string =>
  jwt.sign(payload, SESSION_SECRET, { expiresIn: SESSION_TTL_SECONDS });

export const verifySessionToken = (token: string): SessionTokenPayload | null => {
  try {
    return jwt.verify(token, SESSION_SECRET) as SessionTokenPayload;
  } catch (error) {
    return null;
  }
};

export const setSessionCookie = (res: Response, payload: SessionTokenPayload): void => {
  const token = createSessionToken(payload);

  res.cookie(
    SESSION_COOKIE_NAME,
    token,
    buildCookieOptions({
      maxAge: SESSION_TTL_SECONDS * 1000,
    }),
  );
};

export const clearSessionCookie = (res: Response): void => {
  res.clearCookie(
    SESSION_COOKIE_NAME,
    buildCookieOptions({
      maxAge: 0,
    }),
  );
};

export const extractSessionToken = (req: Request): string | null => {
  if (req.cookies && typeof req.cookies[SESSION_COOKIE_NAME] === 'string') {
    return req.cookies[SESSION_COOKIE_NAME];
  }

  const header = req.header('authorization');

  if (header && header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7);
  }

  return null;
};
