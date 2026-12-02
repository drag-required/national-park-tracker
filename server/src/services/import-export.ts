import crypto from 'node:crypto';
import {
  normalizeText,
  type ImportMode,
  type ImportResult,
  type ParkRecord,
  type ParkVisit,
} from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import {
  mapParkRow,
  mapVisitRow,
  validateCreateCustomPark,
  validateCreateVisit,
} from '../db/mappers.js';
import { getAllParksWithVisits } from '../routes/parks.js';

export interface ParksJsonExport {
  exportedAt: string;
  version: 1;
  customParks: ParkRecord[];
  bucketList: Array<{ parkId: string; bucketListNotes: string }>;
  visits: ParkVisit[];
}

const CSV_HEADERS = [
  'parkId',
  'parkName',
  'countryCode',
  'companions',
  'startDate',
  'endDate',
  'season',
  'favoriteSpot',
  'rating',
  'notes',
  'bucketList',
] as const;

export function exportJson(db: AppDatabase): ParksJsonExport {
  const parks = db.prepare('SELECT * FROM parks ORDER BY country_code DESC, name ASC').all().map(mapParkRow);
  const customParks = parks.filter((p) => p.isCustom);
  const bucketList = parks
    .filter((p) => p.bucketList)
    .map((p) => ({
      parkId: p.id,
      bucketListNotes: p.bucketListNotes,
    }));
  const visits = db
    .prepare("SELECT * FROM park_visits ORDER BY COALESCE(start_date, '') DESC, created_at DESC")
    .all()
    .map(mapVisitRow);

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    customParks,
    bucketList,
    visits,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCsv(db: AppDatabase): string {
  const parks = getAllParksWithVisits(db);
  const lines = [CSV_HEADERS.join(',')];

  for (const park of parks) {
    if (park.visits.length === 0 && park.bucketList) {
      lines.push(
        [
          park.id,
          park.name,
          park.countryCode,
          '',
          '',
          '',
          '',
          park.bucketListNotes,
          '',
          '',
          'true',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
      continue;
    }

    for (const v of park.visits) {
      lines.push(
        [
          park.id,
          park.name,
          park.countryCode,
          v.companions,
          v.startDate,
          v.endDate,
          v.season,
          v.favoriteSpot,
          v.rating,
          v.notes,
          park.bucketList ? 'true' : 'false',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
  }

  return `${lines.join('\r\n')}\r\n`;
}

export function parseCsv(text: string): Record<string, string>[] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.length === 1 && r[0].trim() === '') continue;
    const obj: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      obj[headers[j]] = (r[j] ?? '').trim();
    }
    records.push(obj);
  }

  return records;
}

function visitDedupeKey(
  parkId: string,
  companions: string,
  startDate: string | null,
  endDate: string | null,
  favoriteSpot: string,
): string {
  return [
    parkId,
    companions,
    startDate ?? '',
    endDate ?? '',
    normalizeText(favoriteSpot),
  ].join('|');
}

export function importJsonPayload(
  db: AppDatabase,
  payload: unknown,
  mode: ImportMode,
): ImportResult {
  if (!payload || typeof payload !== 'object') {
    throw new Error('JSON import must be an object.');
  }
  const obj = payload as Record<string, unknown>;
  const customParksRaw = Array.isArray(obj.customParks) ? obj.customParks : [];
  const bucketListRaw = Array.isArray(obj.bucketList) ? obj.bucketList : [];
  const visitsRaw = Array.isArray(obj.visits) ? obj.visits : [];

  const now = new Date().toISOString();
  let addedParks = 0;
  let addedVisits = 0;
  let updatedBucketList = 0;
  let skipped = 0;

  db.exec('BEGIN');
  try {
    if (mode === 'replace') {
      db.exec('DELETE FROM park_visits');
      db.exec('DELETE FROM parks WHERE is_custom = 1');
      db.exec(`UPDATE parks SET bucket_list = 0, bucket_list_notes = ''`);
    }

    const existingParkIds = new Set(
      db
        .prepare('SELECT id FROM parks')
        .all()
        .map((r) => String((r as { id: string }).id)),
    );

    for (const rawCustom of customParksRaw) {
      if (!rawCustom || typeof rawCustom !== 'object') {
        skipped += 1;
        continue;
      }
      const cObj = rawCustom as Record<string, unknown>;
      const customId =
        typeof cObj.id === 'string' && cObj.id.startsWith('custom-')
          ? cObj.id
          : `custom-${crypto.randomUUID()}`;
      if (existingParkIds.has(customId)) {
        skipped += 1;
        continue;
      }
      const validated = validateCreateCustomPark(cObj);
      if (!validated.ok) {
        skipped += 1;
        continue;
      }
      const d = validated.data;
      db.prepare(`
        INSERT INTO parks (
          id, code, name, designation, country_code, country_name,
          state_codes, state_names, region, latitude, longitude,
          established_year, area_sq_km, official_url, is_custom,
          bucket_list, bucket_list_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      `).run(
        customId,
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
      existingParkIds.add(customId);
      addedParks += 1;
    }

    for (const rawBucket of bucketListRaw) {
      if (!rawBucket || typeof rawBucket !== 'object') continue;
      const bObj = rawBucket as Record<string, unknown>;
      const parkId = typeof bObj.parkId === 'string' ? bObj.parkId.trim() : '';
      if (!parkId || !existingParkIds.has(parkId)) continue;
      const notes = typeof bObj.bucketListNotes === 'string' ? bObj.bucketListNotes.trim() : '';
      db.prepare(
        `UPDATE parks SET bucket_list = 1, bucket_list_notes = CASE WHEN ? != '' THEN ? ELSE bucket_list_notes END, updated_at = ? WHERE id = ?`,
      ).run(notes, notes, now, parkId);
      updatedBucketList += 1;
    }

    const existingKeys = new Set<string>();
    if (mode === 'merge') {
      const existingVisits = db.prepare('SELECT * FROM park_visits').all().map(mapVisitRow);
      for (const ev of existingVisits) {
        existingKeys.add(
          visitDedupeKey(ev.parkId, ev.companions, ev.startDate, ev.endDate, ev.favoriteSpot),
        );
      }
    }

    const insertVisit = db.prepare(`
      INSERT INTO park_visits (
        id, park_id, companions, start_date, end_date,
        season, favorite_spot, rating, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const rawVisit of visitsRaw) {
      if (!rawVisit || typeof rawVisit !== 'object') {
        skipped += 1;
        continue;
      }
      const vObj = rawVisit as Record<string, unknown>;
      const parkId = typeof vObj.parkId === 'string' ? vObj.parkId.trim() : '';
      if (!parkId || !existingParkIds.has(parkId)) {
        skipped += 1;
        continue;
      }
      const validated = validateCreateVisit(vObj);
      if (!validated.ok) {
        skipped += 1;
        continue;
      }
      const d = validated.data;
      const key = visitDedupeKey(
        parkId,
        d.companions,
        d.startDate ?? null,
        d.endDate ?? null,
        d.favoriteSpot ?? '',
      );
      if (mode === 'merge' && existingKeys.has(key)) {
        skipped += 1;
        continue;
      }
      existingKeys.add(key);

      insertVisit.run(
        crypto.randomUUID(),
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
      addedVisits += 1;
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const countRow = db.prepare('SELECT COUNT(*) as c FROM park_visits').get() as { c: number };
  return {
    mode,
    addedParks,
    addedVisits,
    updatedBucketList,
    skipped,
    totalVisitsAfter: Number(countRow.c),
  };
}

export function importCsvRecords(
  db: AppDatabase,
  records: Record<string, string>[],
  mode: ImportMode,
): ImportResult {
  const parks = db.prepare('SELECT * FROM parks').all().map(mapParkRow);
  const byId = new Map<string, ParkRecord>();
  const byName = new Map<string, ParkRecord>();
  for (const p of parks) {
    byId.set(p.id, p);
    byName.set(normalizeText(p.name), p);
  }

  const bucketList: Array<{ parkId: string; bucketListNotes: string }> = [];
  const visits: Array<Record<string, unknown>> = [];
  let unmatchedSkipped = 0;

  for (const r of records) {
    const park =
      (r.parkId ? byId.get(r.parkId) : undefined) ??
      (r.parkName ? byName.get(normalizeText(r.parkName)) : undefined);
    if (!park) {
      unmatchedSkipped += 1;
      continue;
    }

    const isBucket = r.bucketList?.toLowerCase() === 'true' || r.bucketList === '1';
    if (isBucket) {
      bucketList.push({
        parkId: park.id,
        bucketListNotes: !r.companions && r.favoriteSpot ? r.favoriteSpot : '',
      });
    }

    if (r.companions) {
      visits.push({
        parkId: park.id,
        companions: r.companions,
        startDate: r.startDate || null,
        endDate: r.endDate || null,
        season: r.season || null,
        favoriteSpot: r.favoriteSpot || '',
        rating: r.rating ? Number(r.rating) : null,
        notes: r.notes || '',
      });
    }
  }

  const result = importJsonPayload(
    db,
    { customParks: [], bucketList, visits },
    mode,
  );
  return {
    ...result,
    skipped: result.skipped + unmatchedSkipped,
  };
}
