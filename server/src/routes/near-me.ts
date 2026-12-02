import { Hono } from 'hono';
import { DEFAULT_NEAR_ME_RADIUS_KM } from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import type { GeocodeService } from '../services/geocode.js';
import { buildNearMeResponse } from '../services/near-me.js';

export function createNearMeRoutes(db: AppDatabase, geocodeService: GeocodeService): Hono {
  const app = new Hono();

  app.get('/near-me', async (c) => {
    const lat = Number(c.req.query('lat'));
    const lng = Number(c.req.query('lng'));
    const radiusParam = c.req.query('radiusKm');
    const radiusKm =
      radiusParam !== undefined ? Number(radiusParam) : DEFAULT_NEAR_ME_RADIUS_KM;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return c.json({ error: 'Valid lat and lng query parameters are required.' }, 400);
    }

    const result = await buildNearMeResponse(db, geocodeService, lat, lng, radiusKm);
    return c.json(result);
  });

  app.get('/geocode/search', async (c) => {
    const q = c.req.query('q') ?? '';
    if (!q.trim()) {
      return c.json({ items: [] });
    }
    const items = await geocodeService.search(q);
    return c.json({ items });
  });

  return app;
}
