import { describe, expect, it } from 'vitest';
import type { NearMeResponse } from '@national-park-tracker/shared';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/connection.js';
import { runMigrations } from '../db/schema.js';
import { seedParksCatalog } from '../db/seed.js';

describe('Near Me & Geocode routes', () => {
  it('finds in-state and nearby parks using offline fallback', async () => {
    const db = openDatabase(':memory:');
    runMigrations(db);
    seedParksCatalog(db);
    const config = loadConfig({ nominatimDisabled: true });
    const app = createApp({ db, config });

    // Near Moab, Utah (close to Arches and Canyonlands)
    const res = await app.request('/api/near-me?lat=38.5733&lng=-109.5498&radiusKm=400');
    expect(res.status).toBe(200);
    const data = (await res.json()) as NearMeResponse;

    expect(data.detectedLocation.source).toBe('offline-fallback');
    expect(data.detectedLocation.stateCode).toBe('US-UT');
    expect(data.inStateParks.length).toBe(5); // Utah's Mighty 5
    expect(data.nearbyParks[0].park.id).toBe('us-arch');

    const searchRes = await app.request('/api/geocode/search?q=Banff');
    expect(searchRes.status).toBe(200);
    const searchJson = (await searchRes.json()) as { items: Array<{ displayName: string }> };
    expect(searchJson.items.some((i) => i.displayName.includes('Banff'))).toBe(true);
    db.close();
  });
});
