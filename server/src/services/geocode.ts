import {
  haversineKm,
  normalizeCountryCode,
  normalizeStateCode,
  normalizeText,
  type DetectedLocation,
  type GeocodeCandidate,
} from '@national-park-tracker/shared';
import type { ServerConfig } from '../config.js';
import { toPlain, toPlainAll, type AppDatabase } from '../db/connection.js';
import { mapParkRow } from '../db/mappers.js';

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  hamlet?: string;
  state?: string;
  province?: string;
  region?: string;
  country?: string;
  country_code?: string;
  'ISO3166-2-lvl4'?: string;
}

interface NominatimResult {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
}

const USER_AGENT = 'NationalParkTracker/1.0 (self-hosted)';

export class GeocodeService {
  private lastRequestAt = 0;

  constructor(
    private readonly db: AppDatabase,
    private readonly config: ServerConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async reverse(lat: number, lng: number): Promise<DetectedLocation> {
    const cacheKey = `rev:${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = this.readCache<DetectedLocation>(cacheKey);
    if (cached) {
      return { ...cached, latitude: lat, longitude: lng, source: 'cache' };
    }

    if (!this.config.nominatimDisabled) {
      try {
        await this.throttle();
        const url = new URL('/reverse', this.config.nominatimUrl);
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('lat', String(lat));
        url.searchParams.set('lon', String(lng));
        url.searchParams.set('addressdetails', '1');
        url.searchParams.set('zoom', '10');

        const res = await this.fetchWithTimeout(url.toString());
        if (res.ok) {
          const data = (await res.json()) as NominatimResult;
          const mapped = this.mapNominatimReverse(data, lat, lng);
          if (mapped) {
            this.writeCache(cacheKey, mapped);
            return mapped;
          }
        }
      } catch {
        // Fall through to offline coordinate fallback
      }
    }

    return this.offlineReverseFallback(lat, lng);
  }

  async search(query: string): Promise<GeocodeCandidate[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const cacheKey = `fwd:${normalizeText(trimmed)}`;
    const cached = this.readCache<GeocodeCandidate[]>(cacheKey);
    if (cached) {
      return cached.map((item) => ({ ...item, source: 'cache' }));
    }

    if (!this.config.nominatimDisabled) {
      try {
        await this.throttle();
        const url = new URL('/search', this.config.nominatimUrl);
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('q', trimmed);
        url.searchParams.set('addressdetails', '1');
        url.searchParams.set('limit', '6');

        const res = await this.fetchWithTimeout(url.toString());
        if (res.ok) {
          const rows = (await res.json()) as NominatimResult[];
          const mapped = rows
            .map((row) => this.mapNominatimCandidate(row))
            .filter((item): item is GeocodeCandidate => item !== null);
          if (mapped.length > 0) {
            this.writeCache(cacheKey, mapped);
            return mapped;
          }
        }
      } catch {
        // Fall through to local catalog search
      }
    }

    return this.localSearchFallback(trimmed);
  }

  private async throttle(): Promise<void> {
    const elapsed = Date.now() - this.lastRequestAt;
    if (elapsed < 1050) {
      await new Promise((resolve) => setTimeout(resolve, 1050 - elapsed));
    }
    this.lastRequestAt = Date.now();
  }

  private async fetchWithTimeout(url: string): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      return await this.fetchImpl(url, {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'en',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private mapNominatimReverse(
    data: NominatimResult,
    lat: number,
    lng: number,
  ): DetectedLocation | null {
    const addr = data.address;
    if (!addr || !addr.country_code) return null;

    const countryCode = normalizeCountryCode(addr.country_code);
    const countryName = addr.country || countryCode;
    const stateCode = normalizeStateCode(addr['ISO3166-2-lvl4']);
    const stateName = addr.state || addr.province || addr.region || null;
    const city =
      addr.city || addr.town || addr.village || addr.municipality || addr.hamlet || null;
    const parts = [city, stateName, countryName].filter(Boolean);

    return {
      latitude: lat,
      longitude: lng,
      city,
      stateCode,
      stateName,
      countryCode,
      countryName,
      displayName: parts.join(', ') || data.display_name || `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
      source: 'nominatim',
    };
  }

  private mapNominatimCandidate(row: NominatimResult): GeocodeCandidate | null {
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const addr = row.address ?? {};
    const countryCode = normalizeCountryCode(addr.country_code || '');
    const countryName = addr.country || countryCode || 'Unknown';
    const stateCode = normalizeStateCode(addr['ISO3166-2-lvl4']);
    const stateName = addr.state || addr.province || addr.region || null;
    const city =
      addr.city || addr.town || addr.village || addr.municipality || addr.hamlet || null;

    return {
      displayName:
        row.display_name || [city, stateName, countryName].filter(Boolean).join(', '),
      city,
      stateCode,
      stateName,
      countryCode: countryCode || 'XX',
      countryName,
      latitude: lat,
      longitude: lng,
      source: 'nominatim',
    };
  }

  private offlineReverseFallback(lat: number, lng: number): DetectedLocation {
    const parks = this.db.prepare('SELECT * FROM parks').all().map(mapParkRow);
    let best: { item: (typeof parks)[number]; dist: number } | null = null;

    for (const item of parks) {
      const dist = haversineKm(lat, lng, item.latitude, item.longitude);
      if (!best || dist < best.dist) {
        best = { item, dist };
      }
    }

    if (best && best.dist <= 600) {
      const p = best.item;
      const stateCode = p.stateCodes[0] ?? null;
      const stateName = p.stateNames[0] ?? null;
      const parts = [stateName, p.countryName].filter(Boolean);
      return {
        latitude: lat,
        longitude: lng,
        city: null,
        stateCode,
        stateName,
        countryCode: p.countryCode,
        countryName: p.countryName,
        displayName: parts.join(', '),
        source: 'offline-fallback',
      };
    }

    return {
      latitude: lat,
      longitude: lng,
      city: null,
      stateCode: null,
      stateName: null,
      countryCode: 'XX',
      countryName: 'Unknown Location',
      displayName: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
      source: 'offline-fallback',
    };
  }

  private localSearchFallback(query: string): GeocodeCandidate[] {
    const norm = normalizeText(query);
    const rows = this.db.prepare('SELECT * FROM parks').all().map(mapParkRow);
    const results: GeocodeCandidate[] = [];

    for (const row of rows) {
      const haystack = normalizeText(
        [
          row.name,
          row.code,
          ...row.stateNames,
          ...row.stateCodes,
          row.region,
          row.countryName,
          row.countryCode,
        ]
          .filter(Boolean)
          .join(' '),
      );
      if (!haystack.includes(norm)) continue;

      const stateCode = row.stateCodes[0] ?? null;
      const stateName = row.stateNames[0] ?? null;
      results.push({
        displayName: [row.name, stateName, row.countryName].filter(Boolean).join(', '),
        city: null,
        stateCode,
        stateName,
        countryCode: row.countryCode,
        countryName: row.countryName,
        latitude: row.latitude,
        longitude: row.longitude,
        source: 'local',
      });

      if (results.length >= 8) break;
    }

    return results;
  }

  private readCache<T>(cacheKey: string): T | null {
    const row = toPlain<{ response_json: string }>(
      this.db.prepare('SELECT response_json FROM geocode_cache WHERE cache_key = ?').get(cacheKey),
    );
    if (!row) return null;
    try {
      return JSON.parse(row.response_json) as T;
    } catch {
      return null;
    }
  }

  private writeCache(cacheKey: string, payload: unknown): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO geocode_cache (cache_key, response_json, created_at) VALUES (?, ?, ?)`,
      )
      .run(cacheKey, JSON.stringify(payload), new Date().toISOString());
  }
}

export function clearGeocodeCache(db: AppDatabase): void {
  db.exec('DELETE FROM geocode_cache');
}

export function countGeocodeCache(db: AppDatabase): number {
  const rows = toPlainAll<{ c: number }>(
    db.prepare('SELECT COUNT(*) as c FROM geocode_cache').all(),
  );
  return rows[0]?.c ?? 0;
}
