import {
  PARK_DESIGNATIONS,
  PARK_REGIONS,
  VISIT_SEASONS,
  deriveParkStatus,
  inferSeasonFromDate,
  isValidCompanionMode,
  normalizeCountryCode,
  normalizeStateCode,
  type CompanionMode,
  type CreateCustomParkInput,
  type CreateVisitInput,
  type ParkDesignation,
  type ParkRecord,
  type ParkRegion,
  type ParkVisit,
  type ParkWithVisits,
  type UpdateParkInput,
  type UpdateVisitInput,
  type VisitSeason,
} from '@national-park-tracker/shared';
import { toPlain } from './connection.js';

interface ParkDbRow {
  id: string;
  code: string | null;
  name: string;
  designation: string;
  country_code: string;
  country_name: string;
  state_codes: string;
  state_names: string;
  region: string;
  latitude: number;
  longitude: number;
  established_year: number | null;
  area_sq_km: number | null;
  official_url: string | null;
  is_custom: number;
  bucket_list: number;
  bucket_list_notes: string;
  created_at: string;
  updated_at: string;
}

interface VisitDbRow {
  id: string;
  park_id: string;
  companions: string;
  start_date: string | null;
  end_date: string | null;
  season: string | null;
  favorite_spot: string;
  rating: number | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map((v) => String(v).trim()).filter(Boolean);
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

export function mapParkRow(raw: unknown): ParkRecord {
  const row = toPlain<ParkDbRow>(raw);
  if (!row) {
    throw new Error('Invalid park database row');
  }
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    designation: row.designation as ParkDesignation,
    countryCode: row.country_code,
    countryName: row.country_name,
    stateCodes: parseJsonStringArray(row.state_codes),
    stateNames: parseJsonStringArray(row.state_names),
    region: row.region as ParkRegion,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    establishedYear: row.established_year === null ? null : Number(row.established_year),
    areaSqKm: row.area_sq_km === null ? null : Number(row.area_sq_km),
    officialUrl: row.official_url,
    isCustom: Boolean(row.is_custom),
    bucketList: Boolean(row.bucket_list),
    bucketListNotes: row.bucket_list_notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapVisitRow(raw: unknown): ParkVisit {
  const row = toPlain<VisitDbRow>(raw);
  if (!row) {
    throw new Error('Invalid visit database row');
  }
  return {
    id: row.id,
    parkId: row.park_id,
    companions: row.companions as CompanionMode,
    startDate: row.start_date,
    endDate: row.end_date,
    season: (row.season as VisitSeason | null) ?? null,
    favoriteSpot: row.favorite_spot ?? '',
    rating: row.rating === null ? null : Number(row.rating),
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function attachVisitsToParks(
  parks: ParkRecord[],
  visits: ParkVisit[],
): ParkWithVisits[] {
  const byPark = new Map<string, ParkVisit[]>();
  for (const visit of visits) {
    const arr = byPark.get(visit.parkId);
    if (arr) {
      arr.push(visit);
    } else {
      byPark.set(visit.parkId, [visit]);
    }
  }

  return parks.map((park) => {
    const parkVisits = (byPark.get(park.id) ?? []).slice().sort((a, b) => {
      const dateA = a.startDate ?? '';
      const dateB = b.startDate ?? '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return b.createdAt.localeCompare(a.createdAt);
    });

    const togetherVisitCount = parkVisits.filter((v) => v.companions === 'together').length;
    const soloVisitCount = parkVisits.length - togetherVisitCount;
    const datedVisits = parkVisits
      .map((v) => v.startDate)
      .filter((d): d is string => Boolean(d));
    const ratings = parkVisits
      .map((v) => v.rating)
      .filter((r): r is number => typeof r === 'number');

    return {
      ...park,
      visits: parkVisits,
      status: deriveParkStatus(parkVisits, park.bucketList),
      visitCount: parkVisits.length,
      togetherVisitCount,
      soloVisitCount,
      latestVisitDate: datedVisits.length > 0 ? datedVisits[0] : null,
      highestRating: ratings.length > 0 ? Math.max(...ratings) : null,
    };
  });
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function cleanStateCodes(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const norm = normalizeStateCode(item);
    if (norm && !out.includes(norm)) out.push(norm);
  }
  return out;
}

function cleanStateNames(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  }
  return out;
}

export function validateCreateCustomPark(
  raw: unknown,
): { ok: true; data: CreateCustomParkInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;

  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return { ok: false, error: 'name is required.' };

  const designationRaw =
    typeof obj.designation === 'string' && obj.designation.trim()
      ? obj.designation.trim()
      : 'Custom';
  if (!PARK_DESIGNATIONS.includes(designationRaw as ParkDesignation)) {
    return { ok: false, error: 'Invalid designation.' };
  }

  const countryCode = normalizeCountryCode(
    typeof obj.countryCode === 'string' ? obj.countryCode : '',
  );
  if (!countryCode || countryCode.length < 2 || countryCode.length > 3) {
    return { ok: false, error: 'countryCode must be a 2-3 letter ISO code.' };
  }

  const countryName = typeof obj.countryName === 'string' ? obj.countryName.trim() : '';
  if (!countryName) return { ok: false, error: 'countryName is required.' };

  const regionRaw =
    typeof obj.region === 'string' && obj.region.trim() ? obj.region.trim() : 'International';
  if (!PARK_REGIONS.includes(regionRaw as ParkRegion)) {
    return { ok: false, error: 'Invalid region.' };
  }

  const latitude = Number(obj.latitude);
  const longitude = Number(obj.longitude);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return { ok: false, error: 'Valid latitude (-90..90) and longitude (-180..180) are required.' };
  }

  const establishedYear =
    obj.establishedYear !== undefined && obj.establishedYear !== null && obj.establishedYear !== ''
      ? Number(obj.establishedYear)
      : null;
  if (establishedYear !== null && (!Number.isInteger(establishedYear) || establishedYear < 1800 || establishedYear > 2100)) {
    return { ok: false, error: 'establishedYear must be a valid 4-digit year.' };
  }

  const areaSqKm =
    obj.areaSqKm !== undefined && obj.areaSqKm !== null && obj.areaSqKm !== ''
      ? Number(obj.areaSqKm)
      : null;
  if (areaSqKm !== null && (!Number.isFinite(areaSqKm) || areaSqKm < 0)) {
    return { ok: false, error: 'areaSqKm must be a non-negative number.' };
  }

  return {
    ok: true,
    data: {
      name,
      designation: designationRaw as ParkDesignation,
      code: typeof obj.code === 'string' && obj.code.trim() ? obj.code.trim().toUpperCase() : null,
      countryCode,
      countryName,
      stateCodes: cleanStateCodes(obj.stateCodes),
      stateNames: cleanStateNames(obj.stateNames),
      region: regionRaw as ParkRegion,
      latitude,
      longitude,
      establishedYear,
      areaSqKm,
      officialUrl:
        typeof obj.officialUrl === 'string' && obj.officialUrl.trim()
          ? obj.officialUrl.trim()
          : null,
      bucketList: Boolean(obj.bucketList),
      bucketListNotes: typeof obj.bucketListNotes === 'string' ? obj.bucketListNotes.trim() : '',
    },
  };
}

export function validateUpdatePark(
  raw: unknown,
  isCustom: boolean,
): { ok: true; data: UpdateParkInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const data: UpdateParkInput = {};

  if (obj.bucketList !== undefined) {
    data.bucketList = Boolean(obj.bucketList);
  }
  if (obj.bucketListNotes !== undefined) {
    if (typeof obj.bucketListNotes !== 'string') {
      return { ok: false, error: 'bucketListNotes must be a string.' };
    }
    data.bucketListNotes = obj.bucketListNotes.trim();
  }

  if (isCustom) {
    if (obj.name !== undefined) {
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (!name) return { ok: false, error: 'name cannot be empty.' };
      data.name = name;
    }
    if (obj.designation !== undefined) {
      if (
        typeof obj.designation !== 'string' ||
        !PARK_DESIGNATIONS.includes(obj.designation as ParkDesignation)
      ) {
        return { ok: false, error: 'Invalid designation.' };
      }
      data.designation = obj.designation as ParkDesignation;
    }
    if (obj.countryCode !== undefined) {
      const cc = normalizeCountryCode(typeof obj.countryCode === 'string' ? obj.countryCode : '');
      if (!cc || cc.length < 2 || cc.length > 3) {
        return { ok: false, error: 'Invalid countryCode.' };
      }
      data.countryCode = cc;
    }
    if (obj.countryName !== undefined) {
      const cn = typeof obj.countryName === 'string' ? obj.countryName.trim() : '';
      if (!cn) return { ok: false, error: 'countryName cannot be empty.' };
      data.countryName = cn;
    }
    if (obj.stateCodes !== undefined) {
      data.stateCodes = cleanStateCodes(obj.stateCodes);
    }
    if (obj.stateNames !== undefined) {
      data.stateNames = cleanStateNames(obj.stateNames);
    }
    if (obj.region !== undefined) {
      if (typeof obj.region !== 'string' || !PARK_REGIONS.includes(obj.region as ParkRegion)) {
        return { ok: false, error: 'Invalid region.' };
      }
      data.region = obj.region as ParkRegion;
    }
    if (obj.latitude !== undefined) {
      const lat = Number(obj.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        return { ok: false, error: 'Invalid latitude.' };
      }
      data.latitude = lat;
    }
    if (obj.longitude !== undefined) {
      const lng = Number(obj.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        return { ok: false, error: 'Invalid longitude.' };
      }
      data.longitude = lng;
    }
    if (obj.officialUrl !== undefined) {
      data.officialUrl =
        typeof obj.officialUrl === 'string' && obj.officialUrl.trim()
          ? obj.officialUrl.trim()
          : null;
    }
  }

  return { ok: true, data };
}

export function validateCreateVisit(
  raw: unknown,
): { ok: true; data: CreateVisitInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;

  const companions = typeof obj.companions === 'string' ? obj.companions.trim() : 'together';
  if (!isValidCompanionMode(companions)) {
    return { ok: false, error: 'companions must be together or solo_<n> (e.g. solo_1).' };
  }

  const startDate =
    typeof obj.startDate === 'string' && obj.startDate.trim() ? obj.startDate.trim() : null;
  if (startDate !== null && !isIsoDate(startDate)) {
    return { ok: false, error: 'startDate must be YYYY-MM-DD.' };
  }

  const endDate =
    typeof obj.endDate === 'string' && obj.endDate.trim() ? obj.endDate.trim() : null;
  if (endDate !== null && !isIsoDate(endDate)) {
    return { ok: false, error: 'endDate must be YYYY-MM-DD.' };
  }

  if (startDate && endDate && endDate < startDate) {
    return { ok: false, error: 'endDate cannot be earlier than startDate.' };
  }

  let season: VisitSeason | null = null;
  if (obj.season !== undefined && obj.season !== null && obj.season !== '') {
    if (typeof obj.season !== 'string' || !VISIT_SEASONS.includes(obj.season as VisitSeason)) {
      return { ok: false, error: 'season must be Spring, Summer, Fall, or Winter.' };
    }
    season = obj.season as VisitSeason;
  } else if (startDate) {
    season = inferSeasonFromDate(startDate);
  }

  let rating: number | null = null;
  if (obj.rating !== undefined && obj.rating !== null && obj.rating !== '') {
    const num = Number(obj.rating);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
      return { ok: false, error: 'rating must be an integer between 1 and 5.' };
    }
    rating = num;
  }

  return {
    ok: true,
    data: {
      companions: companions as CompanionMode,
      startDate,
      endDate,
      season,
      favoriteSpot: typeof obj.favoriteSpot === 'string' ? obj.favoriteSpot.trim() : '',
      rating,
      notes: typeof obj.notes === 'string' ? obj.notes.trim() : '',
    },
  };
}

export function validateUpdateVisit(
  raw: unknown,
): { ok: true; data: UpdateVisitInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const data: UpdateVisitInput = {};

  if (obj.companions !== undefined) {
    if (typeof obj.companions !== 'string' || !isValidCompanionMode(obj.companions)) {
      return { ok: false, error: 'companions must be together or solo_<n> (e.g. solo_1).' };
    }
    data.companions = obj.companions;
  }

  if (obj.startDate !== undefined) {
    if (obj.startDate === null || obj.startDate === '') {
      data.startDate = null;
    } else if (typeof obj.startDate === 'string' && isIsoDate(obj.startDate.trim())) {
      data.startDate = obj.startDate.trim();
    } else {
      return { ok: false, error: 'startDate must be YYYY-MM-DD or null.' };
    }
  }

  if (obj.endDate !== undefined) {
    if (obj.endDate === null || obj.endDate === '') {
      data.endDate = null;
    } else if (typeof obj.endDate === 'string' && isIsoDate(obj.endDate.trim())) {
      data.endDate = obj.endDate.trim();
    } else {
      return { ok: false, error: 'endDate must be YYYY-MM-DD or null.' };
    }
  }

  if (obj.season !== undefined) {
    if (obj.season === null || obj.season === '') {
      data.season = null;
    } else if (
      typeof obj.season === 'string' &&
      VISIT_SEASONS.includes(obj.season as VisitSeason)
    ) {
      data.season = obj.season as VisitSeason;
    } else {
      return { ok: false, error: 'Invalid season.' };
    }
  } else if (data.startDate) {
    data.season = inferSeasonFromDate(data.startDate);
  }

  if (obj.favoriteSpot !== undefined) {
    if (typeof obj.favoriteSpot !== 'string') {
      return { ok: false, error: 'favoriteSpot must be a string.' };
    }
    data.favoriteSpot = obj.favoriteSpot.trim();
  }

  if (obj.rating !== undefined) {
    if (obj.rating === null || obj.rating === '') {
      data.rating = null;
    } else {
      const num = Number(obj.rating);
      if (!Number.isInteger(num) || num < 1 || num > 5) {
        return { ok: false, error: 'rating must be 1..5 or null.' };
      }
      data.rating = num;
    }
  }

  if (obj.notes !== undefined) {
    if (typeof obj.notes !== 'string') {
      return { ok: false, error: 'notes must be a string.' };
    }
    data.notes = obj.notes.trim();
  }

  return { ok: true, data };
}
