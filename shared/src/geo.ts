import type { CompanionMode, ParkStatus, ParkVisit, VisitSeason } from './types.js';

const EARTH_RADIUS_KM = 6371;
const KM_PER_MILE = 1.609344;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function kmToMiles(km: number): number {
  return km / KM_PER_MILE;
}

export function milesToKm(miles: number): number {
  return miles * KM_PER_MILE;
}

export function normalizeText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeCountryCode(code: string | null | undefined): string {
  if (!code) return '';
  return code.trim().toUpperCase();
}

export function normalizeStateCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const trimmed = code.trim().toUpperCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function inferSeasonFromDate(isoDate: string | null | undefined): VisitSeason | null {
  if (!isoDate) return null;
  const match = /^\d{4}-(\d{2})-\d{2}$/.exec(isoDate.trim());
  if (!match) return null;
  const month = Number.parseInt(match[1], 10);
  if (month >= 3 && month <= 5) return 'Spring';
  if (month >= 6 && month <= 8) return 'Summer';
  if (month >= 9 && month <= 11) return 'Fall';
  if (month === 12 || month === 1 || month === 2) return 'Winter';
  return null;
}

export function isValidCompanionMode(value: string): value is CompanionMode {
  return value === 'together' || /^solo_[1-9]\d*$/.test(value);
}

export function parseTravelersEnv(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getCompanionLabel(companions: CompanionMode, travelers: string[]): string {
  if (companions === 'together') {
    return travelers.length >= 2 ? 'Together' : 'Visited';
  }
  const match = /^solo_([1-9]\d*)$/.exec(companions);
  if (match) {
    const idx = Number.parseInt(match[1], 10) - 1;
    const name = travelers[idx] ?? `Traveler ${idx + 1}`;
    return `${name} (Solo)`;
  }
  return 'Solo';
}

export function deriveParkStatus(
  visits: Array<Pick<ParkVisit, 'companions'>>,
  bucketList: boolean,
): ParkStatus {
  if (visits.some((v) => v.companions === 'together')) {
    return 'together';
  }
  if (visits.length > 0) {
    return 'solo';
  }
  if (bucketList) {
    return 'bucket_list';
  }
  return 'unvisited';
}

export function calculateVisitDays(startDate: string | null, endDate: string | null): number {
  if (!startDate) return 0;
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  if (!startMatch) return 0;
  const startUtc = Date.UTC(
    Number.parseInt(startMatch[1], 10),
    Number.parseInt(startMatch[2], 10) - 1,
    Number.parseInt(startMatch[3], 10),
  );
  if (!endDate) return 1;
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate.trim());
  if (!endMatch) return 1;
  const endUtc = Date.UTC(
    Number.parseInt(endMatch[1], 10),
    Number.parseInt(endMatch[2], 10) - 1,
    Number.parseInt(endMatch[3], 10),
  );
  const diffDays = Math.round((endUtc - startUtc) / (24 * 60 * 60 * 1000)) + 1;
  return diffDays >= 1 ? diffDays : 1;
}
