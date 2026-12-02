import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import type { ServerConfig } from './config.js';
import type { AppDatabase } from './db/connection.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRoutes } from './routes/auth.js';
import { createHealthRoutes } from './routes/health.js';
import { createNearMeRoutes } from './routes/near-me.js';
import { createParksRoutes } from './routes/parks.js';
import { createStatsRoutes } from './routes/stats.js';
import { createTransferRoutes } from './routes/transfer.js';
import { createVisitRoutes } from './routes/visits.js';
import { GeocodeService } from './services/geocode.js';

export interface CreateAppOptions {
  db: AppDatabase;
  config: ServerConfig;
  fetchImpl?: typeof fetch;
}

export function createApp({ db, config, fetchImpl }: CreateAppOptions): Hono {
  const app = new Hono();
  const geocodeService = new GeocodeService(db, config, fetchImpl);

  app.use('/api/*', createAuthMiddleware(db, config));

  app.route('/api', createHealthRoutes(db, config));
  app.route('/api/auth', createAuthRoutes(db, config));
  app.route('/api/parks', createParksRoutes(db));
  app.route('/api/visits', createVisitRoutes(db));
  app.route('/api', createNearMeRoutes(db, geocodeService));
  app.route('/api/stats', createStatsRoutes(db));
  app.route('/api', createTransferRoutes(db));

  app.all('/api/*', (c) => c.json({ error: 'Not Found' }, 404));

  if (fs.existsSync(config.staticDir)) {
    const relativeStaticRoot = path.relative(process.cwd(), config.staticDir) || '.';
    app.use('/*', serveStatic({ root: relativeStaticRoot }));

    const indexHtmlPath = path.join(config.staticDir, 'index.html');
    app.get('*', (c) => {
      if (fs.existsSync(indexHtmlPath)) {
        const html = fs.readFileSync(indexHtmlPath, 'utf8');
        return c.html(html);
      }
      return c.text('Not Found', 404);
    });
  }

  return app;
}
