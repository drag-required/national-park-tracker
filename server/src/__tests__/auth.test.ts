import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/connection.js';
import { runMigrations } from '../db/schema.js';
import { seedParksCatalog } from '../db/seed.js';

function createAuthApp(publicReadOnly: boolean) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedParksCatalog(db);
  const config = loadConfig({
    adminPassword: 'test-password-123',
    publicReadOnly,
    nominatimDisabled: true,
  });
  return { app: createApp({ db, config }), db };
}

describe('Auth middleware and routes', () => {
  it('allows GET in publicReadOnly mode and blocks writes until login', async () => {
    const { app, db } = createAuthApp(true);

    const getRes = await app.request('/api/parks');
    expect(getRes.status).toBe(200);

    const unauthPost = await app.request('/api/parks/us-yose/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companions: 'together' }),
    });
    expect(unauthPost.status).toBe(401);

    const badLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' }),
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'test-password-123' }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers.get('set-cookie');
    expect(cookie).toContain('npt_session=');

    const authPost = await app.request('/api/parks/us-yose/visits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie!.split(';')[0],
      },
      body: JSON.stringify({ companions: 'together', startDate: '2025-05-20' }),
    });
    expect(authPost.status).toBe(201);
    db.close();
  });

  it('blocks GET requests when publicReadOnly is false', async () => {
    const { app, db } = createAuthApp(false);
    const getRes = await app.request('/api/parks');
    expect(getRes.status).toBe(401);
    db.close();
  });
});
