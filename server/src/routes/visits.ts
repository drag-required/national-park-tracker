import { Hono } from 'hono';
import type { AppDatabase } from '../db/connection.js';
import { mapVisitRow, validateUpdateVisit } from '../db/mappers.js';
import { getParkWithVisitsById } from './parks.js';

export function createVisitRoutes(db: AppDatabase): Hono {
  const app = new Hono();

  app.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const existingRow = db.prepare('SELECT * FROM park_visits WHERE id = ?').get(id);
    if (!existingRow) {
      return c.json({ error: 'Visit not found' }, 404);
    }
    const existing = mapVisitRow(existingRow);

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = validateUpdateVisit(body);
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const d = parsed.data;
    const nextStart = d.startDate !== undefined ? d.startDate : existing.startDate;
    const nextEnd = d.endDate !== undefined ? d.endDate : existing.endDate;
    if (nextStart && nextEnd && nextEnd < nextStart) {
      return c.json({ error: 'endDate cannot be earlier than startDate.' }, 400);
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE park_visits SET
        companions = ?,
        start_date = ?,
        end_date = ?,
        season = ?,
        favorite_spot = ?,
        rating = ?,
        notes = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      d.companions ?? existing.companions,
      nextStart,
      nextEnd,
      d.season !== undefined ? d.season : existing.season,
      d.favoriteSpot ?? existing.favoriteSpot,
      d.rating !== undefined ? d.rating : existing.rating,
      d.notes ?? existing.notes,
      now,
      id,
    );

    const updated = mapVisitRow(db.prepare('SELECT * FROM park_visits WHERE id = ?').get(id));
    const park = getParkWithVisitsById(db, existing.parkId);
    return c.json({ item: updated, park });
  });

  app.delete('/:id', (c) => {
    const id = c.req.param('id');
    const existingRow = db.prepare('SELECT * FROM park_visits WHERE id = ?').get(id);
    if (!existingRow) {
      return c.json({ error: 'Visit not found' }, 404);
    }
    const existing = mapVisitRow(existingRow);
    db.prepare('DELETE FROM park_visits WHERE id = ?').run(id);
    const park = getParkWithVisitsById(db, existing.parkId);
    return c.json({ ok: true, id, park });
  });

  return app;
}
