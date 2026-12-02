import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import type { AuthStatus } from '@national-park-tracker/shared';
import type { ServerConfig } from '../config.js';
import type { AppDatabase } from '../db/connection.js';
import {
  createSessionToken,
  getOrCreateSessionSecret,
  isRequestAuthenticated,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from '../middleware/auth.js';

export function createAuthRoutes(db: AppDatabase, config: ServerConfig): Hono {
  const app = new Hono();

  app.get('/status', (c) => {
    const authEnabled = Boolean(config.adminPassword);
    const authenticated = isRequestAuthenticated(c, db, config);
    const payload: AuthStatus = {
      authEnabled,
      publicReadOnly: config.publicReadOnly,
      authenticated,
      canEdit: !authEnabled || authenticated,
    };
    return c.json(payload);
  });

  app.post('/login', async (c) => {
    if (!config.adminPassword) {
      return c.json({ ok: true, authenticated: true, canEdit: true });
    }

    let password = '';
    try {
      const body = (await c.req.json()) as { password?: unknown };
      password = typeof body.password === 'string' ? body.password : '';
    } catch {
      return c.json({ error: 'Invalid request body' }, 400);
    }

    if (!verifyPassword(password, config.adminPassword)) {
      return c.json({ error: 'Invalid password' }, 401);
    }

    const secret = getOrCreateSessionSecret(db, config);
    const token = createSessionToken(secret);
    const isHttps =
      c.req.header('x-forwarded-proto') === 'https' || c.req.url.startsWith('https://');

    setCookie(c, SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: isHttps,
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return c.json({ ok: true, authenticated: true, canEdit: true });
  });

  app.post('/logout', (c) => {
    deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
    return c.json({ ok: true, authenticated: !config.adminPassword });
  });

  return app;
}
