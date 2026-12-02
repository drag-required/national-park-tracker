import { describe, expect, it } from 'vitest';
import type { ImportResult } from '@national-park-tracker/shared';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/connection.js';
import { runMigrations } from '../db/schema.js';
import { seedParksCatalog } from '../db/seed.js';

function setupApp() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedParksCatalog(db);
  const config = loadConfig({ nominatimDisabled: true });
  return { app: createApp({ db, config }), db };
}

describe('Import / Export routes', () => {
  it('exports and imports JSON and CSV in merge and replace modes', async () => {
    const { app, db } = setupApp();

    await app.request('/api/parks/us-yose', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucketList: true, bucketListNotes: 'Half Dome' }),
    });
    await app.request('/api/parks/us-yose/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companions: 'together',
        startDate: '2024-06-15',
        favoriteSpot: 'Mist Trail',
        rating: 5,
      }),
    });
    await app.request('/api/parks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Plitvice Lakes National Park',
        countryCode: 'HR',
        countryName: 'Croatia',
        region: 'International',
        latitude: 44.8654,
        longitude: 15.582,
      }),
    });

    const jsonRes = await app.request('/api/export/json');
    expect(jsonRes.status).toBe(200);
    const exportedJson = await jsonRes.text();

    const csvRes = await app.request('/api/export/csv');
    expect(csvRes.status).toBe(200);
    const exportedCsv = await csvRes.text();
    expect(exportedCsv).toContain('us-yose');
    expect(exportedCsv).toContain('Mist Trail');

    // Merge import onto same DB skips duplicates
    const mergeRes = await app.request('/api/import/json?mode=merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: exportedJson,
    });
    expect(mergeRes.status).toBe(200);
    const mergeStats = (await mergeRes.json()) as ImportResult;
    expect(mergeStats.addedVisits).toBe(0);
    expect(mergeStats.skipped).toBeGreaterThanOrEqual(2);

    // Replace import into fresh DB restores everything
    const fresh = setupApp();
    const replaceRes = await fresh.app.request('/api/import/json?mode=replace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: exportedJson,
    });
    expect(replaceRes.status).toBe(200);
    const replaceStats = (await replaceRes.json()) as ImportResult;
    expect(replaceStats.addedParks).toBe(1);
    expect(replaceStats.addedVisits).toBe(1);
    expect(replaceStats.totalVisitsAfter).toBe(1);

    // CSV import in merge mode on fresh DB with extra row
    const csvImportRes = await fresh.app.request('/api/import/csv?mode=merge', {
      method: 'POST',
      body: `${exportedCsv}ca-banf,Banff National Park,CA,together,2025-08-01,2025-08-05,Summer,Plain of Six Glaciers,5,Amazing,false\r\n`,
    });
    expect(csvImportRes.status).toBe(200);
    const csvStats = (await csvImportRes.json()) as ImportResult;
    expect(csvStats.addedVisits).toBe(1);
    expect(csvStats.totalVisitsAfter).toBe(2);

    db.close();
    fresh.db.close();
  });
});
