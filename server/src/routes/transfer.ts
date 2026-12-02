import { Hono } from 'hono';
import type { ImportMode } from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import {
  exportCsv,
  exportJson,
  importCsvRecords,
  importJsonPayload,
  parseCsv,
} from '../services/import-export.js';

export function createTransferRoutes(db: AppDatabase): Hono {
  const app = new Hono();

  app.get('/export/:format', (c) => {
    const format = c.req.param('format').toLowerCase();
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      const payload = exportJson(db);
      return c.text(JSON.stringify(payload, null, 2), 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="national-parks-${dateStamp}.json"`,
      });
    }

    if (format === 'csv') {
      const csv = exportCsv(db);
      return c.text(csv, 200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="national-parks-${dateStamp}.csv"`,
      });
    }

    return c.json({ error: 'Unsupported export format. Use json or csv.' }, 400);
  });

  app.post('/import/:format', async (c) => {
    const format = c.req.param('format').toLowerCase();
    const modeParam = (c.req.query('mode') ?? 'merge').toLowerCase();
    if (modeParam !== 'merge' && modeParam !== 'replace') {
      return c.json({ error: 'mode must be merge or replace' }, 400);
    }
    const mode: ImportMode = modeParam;

    try {
      if (format === 'json') {
        const body = (await c.req.json()) as unknown;
        const result = importJsonPayload(db, body, mode);
        return c.json(result);
      }

      if (format === 'csv') {
        const text = await c.req.text();
        const records = parseCsv(text);
        if (records.length === 0) {
          return c.json({ error: 'CSV file contains no data rows.' }, 400);
        }
        const result = importCsvRecords(db, records, mode);
        return c.json(result);
      }

      return c.json({ error: 'Unsupported import format. Use json or csv.' }, 400);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Import failed';
      return c.json({ error: message }, 400);
    }
  });

  return app;
}
