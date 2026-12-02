import crypto from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { ServerConfig } from '../config.js';
import { toPlain, type AppDatabase } from '../db/connection.js';

export const SESSION_COOKIE_NAME = 'npt_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function getOrCreateSessionSecret(db: AppDatabase, config: ServerConfig): string {
  if (config.sessionSecret) {
    return config.sessionSecret;
  }
  const existing = toPlain<{ value: string }>(
    db.prepare(`SELECT value FROM meta WHERE key = 'session_secret'`).get(),
  );
  if (existing?.value) {
    return existing.value;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('session_secret', ?)`).run(generated);
  return generated;
}

export function verifyPassword(input: string, expected: string): boolean {
  if (!expected) return false;
  const inputHash = crypto.createHash('sha256').update(input).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

export function createSessionToken(secret: string, nowMs = Date.now()): string {
  const exp = String(nowMs + SESSION_TTL_MS);
  const sig = crypto.createHmac('sha256', secret).update(exp).digest('hex');
  return `${exp}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  nowMs = Date.now(),
): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sigHex] = parts;
  if (!expStr || !sigHex) return false;
  const exp = Number.parseInt(expStr, 10);
  if (!Number.isFinite(exp) || exp < nowMs) return false;

  const expectedSigHex = crypto.createHmac('sha256', secret).update(expStr).digest('hex');
  if (sigHex.length !== expectedSigHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(sigHex, 'hex'), Buffer.from(expectedSigHex, 'hex'));
  } catch {
    return false;
  }
}

export function isRequestAuthenticated(
  c: Context,
  db: AppDatabase,
  config: ServerConfig,
): boolean {
  if (!config.adminPassword) return true;
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const secret = getOrCreateSessionSecret(db, config);
  return verifySessionToken(token, secret);
}

export function createAuthMiddleware(db: AppDatabase, config: ServerConfig): MiddlewareHandler {
  return async (c, next) => {
    if (!config.adminPassword) {
      return next();
    }

    const reqPath = c.req.path;
    if (
      reqPath === '/api/health' ||
      reqPath === '/api/config' ||
      reqPath === '/api/auth/status' ||
      reqPath === '/api/auth/login' ||
      reqPath === '/api/auth/logout'
    ) {
      return next();
    }

    const method = c.req.method.toUpperCase();
    const isReadMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
    if (config.publicReadOnly && isReadMethod) {
      return next();
    }

    if (!isRequestAuthenticated(c, db, config)) {
      return c.json({ error: 'Authentication required' }, 401);
    }

    return next();
  };
}
