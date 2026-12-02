import { describe, expect, it } from 'vitest';
import type { ParkWithVisits, StatsResponse } from '@national-park-tracker/shared';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/connection.js';
import { runMigrations } from '../db/schema.js';
import { seedParksCatalog } from '../db/seed.js';

function createTestApp(travelers?: string[]) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedParksCatalog(db);
  const config = loadConfig({ nominatimDisabled: true, adminPassword: '', travelers });
  return { app: createApp({ db, config }), db };
}

describe('Parks & Visits API', () => {
  it('tracks status transitions, multi-visits, custom parks, and stats', async () => {
    const { app, db } = createTestApp();

    const defaultCfgRes = await app.request('/api/config');
    expect(defaultCfgRes.status).toBe(200);
    expect(await defaultCfgRes.json()).toMatchObject({ travelers: [] });

    // Toggle bucket list on Banff
    const bucketRes = await app.request('/api/parks/ca-banf', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucketList: true, bucketListNotes: 'Lake Louise' }),
    });
    expect(bucketRes.status).toBe(200);
    const bucketJson = (await bucketRes.json()) as { item: ParkWithVisits };
    expect(bucketJson.item.status).toBe('bucket_list');

    // Add a solo visit to Banff -> status becomes solo
    const soloRes = await app.request('/api/parks/ca-banf/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companions: 'solo_1',
        startDate: '2022-07-10',
        endDate: '2022-07-12',
        favoriteSpot: 'Moraine Lake',
        rating: 5,
      }),
    });
    expect(soloRes.status).toBe(201);
    const soloJson = (await soloRes.json()) as {
      item: { id: string; season: string };
      park: ParkWithVisits;
    };
    expect(soloJson.item.season).toBe('Summer');
    expect(soloJson.park.status).toBe('solo');
    expect(soloJson.park.bucketList).toBe(true);

    // Add a together visit to Yellowstone (multi-state WY/MT/ID)
    const yellRes = await app.request('/api/parks/us-yell/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companions: 'together',
        startDate: '2024-09-14',
        endDate: '2024-09-18',
        favoriteSpot: 'Grand Prismatic',
        rating: 5,
      }),
    });
    expect(yellRes.status).toBe(201);
    const yellJson = (await yellRes.json()) as {
      item: { id: string; season: string };
      park: ParkWithVisits;
    };
    expect(yellJson.item.season).toBe('Fall');
    expect(yellJson.park.status).toBe('together');

    // Update visit rating & delete check
    const patchVisitRes = await app.request(`/api/visits/${soloJson.item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companions: 'together', rating: 4 }),
    });
    expect(patchVisitRes.status).toBe(200);
    const patchVisitJson = (await patchVisitRes.json()) as { park: ParkWithVisits };
    expect(patchVisitJson.park.status).toBe('together');

    // Create and delete custom park
    const customRes = await app.request('/api/parks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Torres del Paine National Park',
        countryCode: 'CL',
        countryName: 'Chile',
        region: 'International',
        latitude: -50.9423,
        longitude: -73.4068,
        bucketList: true,
      }),
    });
    expect(customRes.status).toBe(201);
    const customJson = (await customRes.json()) as { item: ParkWithVisits };
    expect(customJson.item.isCustom).toBe(true);

    // Official park cannot be deleted
    const delOfficial = await app.request('/api/parks/us-yose', { method: 'DELETE' });
    expect(delOfficial.status).toBe(400);

    // Stats check
    const statsRes = await app.request('/api/stats');
    expect(statsRes.status).toBe(200);
    const stats = (await statsRes.json()) as StatsResponse;
    expect(stats.usTogetherCount).toBe(1);
    expect(stats.caTogetherCount).toBe(1);
    expect(stats.naTogetherCount).toBe(2);
    expect(stats.totalTrips).toBe(2);
    expect(stats.totalParkDays).toBe(8); // 3 days Banff + 5 days Yellowstone
    expect(stats.statesVisitedTogetherCount).toBe(3); // Yellowstone credits WY, MT, ID
    expect(stats.provincesVisitedTogetherCount).toBe(1);
    expect(stats.customParksCount).toBe(1);

    const delCustom = await app.request(`/api/parks/${customJson.item.id}`, { method: 'DELETE' });
    expect(delCustom.status).toBe(200);
    db.close();
  });

  it('returns configured travelers in /api/config', async () => {
    const { app, db } = createTestApp(['Alex', 'Jordan']);
    const res = await app.request('/api/config');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ travelers: ['Alex', 'Jordan'] });
    db.close();
  });
});
