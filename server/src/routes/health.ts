import { Hono } from 'hono';
import type { AppConfig } from '@national-park-tracker/shared';
import type { ServerConfig } from '../config.js';
import { toPlain, type AppDatabase } from '../db/connection.js';

export function createHealthRoutes(db: AppDatabase, config: ServerConfig): Hono {
  const app = new Hono();

  app.get('/health', (c) => {
    const parksRow = toPlain<{ count: number }>(
      db.prepare('SELECT COUNT(*) as count FROM parks').get(),
    );
    const visitsRow = toPlain<{ count: number }>(
      db.prepare('SELECT COUNT(*) as count FROM park_visits').get(),
    );
    return c.json({
      ok: true,
      parksCount: parksRow?.count ?? 0,
      visitsCount: visitsRow?.count ?? 0,
    });
  });

  app.get('/config', (c) => {
    const payload: AppConfig = {
      appTitle: config.appTitle,
      authEnabled: Boolean(config.adminPassword),
      publicReadOnly: config.publicReadOnly,
      mapStyleLightUrl: config.mapStyleLightUrl,
      mapStyleDarkUrl: config.mapStyleDarkUrl,
      travelers: config.travelers,
    };
    return c.json(payload);
  });

  return app;
}
