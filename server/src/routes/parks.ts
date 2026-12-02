import crypto from 'node:crypto';
import { Hono } from 'hono';
import type { ParkWithVisits } from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import {
  attachVisitsToParks,
  mapParkRow,
  mapVisitRow,
  validateCreateCustomPark,
  validateCreateVisit,
  validateUpdatePark,
} from '../db/mappers.js';

export function getAllParksWithVisits(db: AppDatabase): ParkWithVisits[] {
  const parks = db
    .prepare('SELECT * FROM parks ORDER BY country_code DESC, name ASC')
    .all()
    .map(mapParkRow);
  const visits = db
    .prepare("SELECT * FROM park_visits ORDER BY COALESCE(start_date, '') DESC, created_at DESC")
    .all()
    .map(mapVisitRow);
  return attachVisitsToParks(parks, visits);
}

export function getParkWithVisitsById(db: AppDatabase, id: string): ParkWithVisits | null {
  const row = db.prepare('SELECT * FROM parks WHERE id = ?').get(id);
  if (!row) return null;
  const park = mapParkRow(row);
  const visits = db
    .prepare("SELECT * FROM park_visits WHERE park_id = ? ORDER BY COALESCE(start_date, '') DESC, created_at DESC")
    .all(id)
    .map(mapVisitRow);
  return attachVisitsToParks([park], visits)[0] ?? null;
}

export function createParksRoutes(db: AppDatabase): Hono {
  const app = new Hono();

  app.get('/', (c) => {
    const items = getAllParksWithVisits(db);
    return c.json({ items });
  });

  app.post('/', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = validateCreateCustomPark(body);
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const id = `custom-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const d = parsed.data;

    db.prepare(`
      INSERT INTO parks (
        id, code, name, designation, country_code, country_name,
        state_codes, state_names, region, latitude, longitude,
        established_year, area_sq_km, official_url, is_custom,
        bucket_list, bucket_list_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `).run(
      id,
      d.code ?? null,
      d.name,
      d.designation ?? 'Custom',
      d.countryCode,
      d.countryName,
      JSON.stringify(d.stateCodes ?? []),
      JSON.stringify(d.stateNames ?? []),
      d.region ?? 'International',
      d.latitude,
      d.longitude,
      d.establishedYear ?? null,
      d.areaSqKm ?? null,
      d.officialUrl ?? null,
      d.bucketList ? 1 : 0,
      d.bucketListNotes ?? '',
      now,
      now,
    );

    const created = getParkWithVisitsById(db, id);
    return c.json({ item: created }, 201);
  });

  app.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const existingRow = db.prepare('SELECT * FROM parks WHERE id = ?').get(id);
    if (!existingRow) {
      return c.json({ error: 'Park not found' }, 404);
    }
    const existing = mapParkRow(existingRow);

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = validateUpdatePark(body, existing.isCustom);
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const d = parsed.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE parks SET
        name = ?,
        designation = ?,
        country_code = ?,
        country_name = ?,
        state_codes = ?,
        state_names = ?,
        region = ?,
        latitude = ?,
        longitude = ?,
        official_url = ?,
        bucket_list = ?,
        bucket_list_notes = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      d.name ?? existing.name,
      d.designation ?? existing.designation,
      d.countryCode ?? existing.countryCode,
      d.countryName ?? existing.countryName,
      JSON.stringify(d.stateCodes ?? existing.stateCodes),
      JSON.stringify(d.stateNames ?? existing.stateNames),
      d.region ?? existing.region,
      d.latitude ?? existing.latitude,
      d.longitude ?? existing.longitude,
      d.officialUrl !== undefined ? d.officialUrl : existing.officialUrl,
      (d.bucketList ?? existing.bucketList) ? 1 : 0,
      d.bucketListNotes ?? existing.bucketListNotes,
      now,
      id,
    );

    const updated = getParkWithVisitsById(db, id);
    return c.json({ item: updated });
  });

  app.delete('/:id', (c) => {
    const id = c.req.param('id');
    const existingRow = db.prepare('SELECT * FROM parks WHERE id = ?').get(id);
    if (!existingRow) {
      return c.json({ error: 'Park not found' }, 404);
    }
    const existing = mapParkRow(existingRow);
    if (!existing.isCustom) {
      return c.json({ error: 'Official catalog parks cannot be deleted.' }, 400);
    }
    db.prepare('DELETE FROM parks WHERE id = ?').run(id);
    return c.json({ ok: true, id });
  });

  app.post('/:parkId/visits', async (c) => {
    const parkId = c.req.param('parkId');
    const parkRow = db.prepare('SELECT id FROM parks WHERE id = ?').get(parkId);
    if (!parkRow) {
      return c.json({ error: 'Park not found' }, 404);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = validateCreateVisit(body);
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const d = parsed.data;
    const visitId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO park_visits (
        id, park_id, companions, start_date, end_date,
        season, favorite_spot, rating, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      visitId,
      parkId,
      d.companions,
      d.startDate ?? null,
      d.endDate ?? null,
      d.season ?? null,
      d.favoriteSpot ?? '',
      d.rating ?? null,
      d.notes ?? '',
      now,
      now,
    );

    const visit = mapVisitRow(db.prepare('SELECT * FROM park_visits WHERE id = ?').get(visitId));
    const park = getParkWithVisitsById(db, parkId);
    return c.json({ item: visit, park }, 201);
  });

  return app;
}
