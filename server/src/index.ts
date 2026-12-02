import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { runMigrations } from './db/schema.js';
import { seedParksCatalog } from './db/seed.js';

const config = loadConfig();
const db = openDatabase(config.dbPath);
runMigrations(db);
const parksCount = seedParksCatalog(db);

const app = createApp({ db, config });

const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
  },
  (info) => {
    console.log(
      `[national-park-tracker] Listening on http://0.0.0.0:${info.port} (parks=${parksCount}, auth=${Boolean(config.adminPassword)})`,
    );
  },
);

function shutdown(signal: string): void {
  console.log(`[national-park-tracker] Received ${signal}, shutting down...`);
  server.close(() => {
    try {
      db.close();
    } catch {
      // Ignore close errors during shutdown
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
