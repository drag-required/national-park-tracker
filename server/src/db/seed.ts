import type { AppDatabase } from './connection.js';
import { NORTH_AMERICA_PARKS } from '../data/north-america-parks.js';

export function seedParksCatalog(db: AppDatabase): number {
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO parks (
      id, code, name, designation, country_code, country_name,
      state_codes, state_names, region, latitude, longitude,
      established_year, area_sq_km, official_url, is_custom,
      bucket_list, bucket_list_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '', ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      name = excluded.name,
      designation = excluded.designation,
      country_code = excluded.country_code,
      country_name = excluded.country_name,
      state_codes = excluded.state_codes,
      state_names = excluded.state_names,
      region = excluded.region,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      established_year = excluded.established_year,
      area_sq_km = excluded.area_sq_km,
      official_url = excluded.official_url,
      is_custom = 0,
      updated_at = excluded.updated_at
  `);

  db.exec('BEGIN');
  try {
    for (const item of NORTH_AMERICA_PARKS) {
      upsert.run(
        item.id,
        item.code,
        item.name,
        item.designation,
        item.countryCode,
        item.countryName,
        JSON.stringify(item.stateCodes),
        JSON.stringify(item.stateNames),
        item.region,
        item.latitude,
        item.longitude,
        item.establishedYear,
        item.areaSqKm,
        item.officialUrl,
        now,
        now,
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return NORTH_AMERICA_PARKS.length;
}
