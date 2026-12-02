import { describe, expect, it } from 'vitest';
import { CA_PARKS_TOTAL, NA_PARKS_TOTAL, US_PARKS_TOTAL } from '@national-park-tracker/shared';
import { NORTH_AMERICA_PARKS } from '../data/north-america-parks.js';
import { openDatabase } from '../db/connection.js';
import { runMigrations } from '../db/schema.js';
import { seedParksCatalog } from '../db/seed.js';

describe('North America parks catalog', () => {
  it('contains exact 64 US and 48 Canada parks (112 total)', () => {
    const us = NORTH_AMERICA_PARKS.filter((p) => p.countryCode === 'US');
    const ca = NORTH_AMERICA_PARKS.filter((p) => p.countryCode === 'CA');
    const caReserves = ca.filter((p) => p.designation === 'National Park Reserve');

    expect(us).toHaveLength(US_PARKS_TOTAL);
    expect(ca).toHaveLength(CA_PARKS_TOTAL);
    expect(caReserves).toHaveLength(11);
    expect(NORTH_AMERICA_PARKS).toHaveLength(NA_PARKS_TOTAL);
  });

  it('has unique IDs, valid coordinates, and non-empty state/province codes', () => {
    const ids = new Set<string>();
    for (const park of NORTH_AMERICA_PARKS) {
      expect(ids.has(park.id)).toBe(false);
      ids.add(park.id);
      expect(park.latitude).toBeGreaterThanOrEqual(-90);
      expect(park.latitude).toBeLessThanOrEqual(90);
      expect(park.longitude).toBeGreaterThanOrEqual(-180);
      expect(park.longitude).toBeLessThanOrEqual(180);
      expect(park.stateCodes.length).toBeGreaterThan(0);
      expect(park.stateNames.length).toBe(park.stateCodes.length);
    }

    expect(ids.has('us-chir')).toBe(true);
    expect(ids.has('ca-pitu')).toBe(true);
    expect(ids.has('us-yell')).toBe(true);
  });

  it('re-seeds idempotently without wiping bucket list flags', () => {
    const db = openDatabase(':memory:');
    runMigrations(db);
    seedParksCatalog(db);

    db.prepare(`UPDATE parks SET bucket_list = 1, bucket_list_notes = 'Fall foliage' WHERE id = 'ca-banf'`).run();
    const count = seedParksCatalog(db);
    expect(count).toBe(NA_PARKS_TOTAL);

    const row = db
      .prepare(`SELECT bucket_list, bucket_list_notes FROM parks WHERE id = 'ca-banf'`)
      .get() as { bucket_list: number; bucket_list_notes: string };
    expect(row.bucket_list).toBe(1);
    expect(row.bucket_list_notes).toBe('Fall foliage');
    db.close();
  });
});
