import type { AppDatabase } from './connection.js';

export function runMigrations(db: AppDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parks (
      id TEXT PRIMARY KEY,
      code TEXT,
      name TEXT NOT NULL,
      designation TEXT NOT NULL CHECK (designation IN ('National Park', 'National Park Reserve', 'Custom')),
      country_code TEXT NOT NULL,
      country_name TEXT NOT NULL,
      state_codes TEXT NOT NULL,
      state_names TEXT NOT NULL,
      region TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      established_year INTEGER,
      area_sq_km REAL,
      official_url TEXT,
      is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
      bucket_list INTEGER NOT NULL DEFAULT 0 CHECK (bucket_list IN (0, 1)),
      bucket_list_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS park_visits (
      id TEXT PRIMARY KEY,
      park_id TEXT NOT NULL REFERENCES parks(id) ON DELETE CASCADE,
      companions TEXT NOT NULL CHECK (companions = 'together' OR companions LIKE 'solo_%'),
      start_date TEXT,
      end_date TEXT,
      season TEXT CHECK (season IS NULL OR season IN ('Spring', 'Summer', 'Fall', 'Winter')),
      favorite_spot TEXT NOT NULL DEFAULT '',
      rating INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS geocode_cache (
      cache_key TEXT PRIMARY KEY,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_parks_country ON parks(country_code);
    CREATE INDEX IF NOT EXISTS idx_parks_region ON parks(region);
    CREATE INDEX IF NOT EXISTS idx_parks_custom ON parks(is_custom);

    CREATE INDEX IF NOT EXISTS idx_visits_park ON park_visits(park_id);
    CREATE INDEX IF NOT EXISTS idx_visits_companions ON park_visits(companions);
    CREATE INDEX IF NOT EXISTS idx_visits_start_date ON park_visits(start_date);
  `);

  const existingTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'park_visits'`)
    .get() as { sql?: string } | undefined;

  if (existingTable?.sql && !existingTable.sql.includes("solo_%")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN TRANSACTION;

      CREATE TABLE park_visits_new (
        id TEXT PRIMARY KEY,
        park_id TEXT NOT NULL REFERENCES parks(id) ON DELETE CASCADE,
        companions TEXT NOT NULL CHECK (companions = 'together' OR companions LIKE 'solo_%'),
        start_date TEXT,
        end_date TEXT,
        season TEXT CHECK (season IS NULL OR season IN ('Spring', 'Summer', 'Fall', 'Winter')),
        favorite_spot TEXT NOT NULL DEFAULT '',
        rating INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO park_visits_new (
        id, park_id, companions, start_date, end_date, season, favorite_spot, rating, notes, created_at, updated_at
      )
      SELECT
        id,
        park_id,
        CASE
          WHEN companions = 'together' THEN 'together'
          WHEN companions LIKE 'solo_%' THEN companions
          ELSE 'solo_1'
        END,
        start_date,
        end_date,
        season,
        favorite_spot,
        rating,
        notes,
        created_at,
        updated_at
      FROM park_visits;

      DROP TABLE park_visits;
      ALTER TABLE park_visits_new RENAME TO park_visits;

      CREATE INDEX IF NOT EXISTS idx_visits_park ON park_visits(park_id);
      CREATE INDEX IF NOT EXISTS idx_visits_companions ON park_visits(companions);
      CREATE INDEX IF NOT EXISTS idx_visits_start_date ON park_visits(start_date);

      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }

  db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '2')`).run();
}
