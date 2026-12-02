import { describe, expect, it } from 'vitest';
import {
  calculateVisitDays,
  deriveParkStatus,
  getCompanionLabel,
  haversineKm,
  inferSeasonFromDate,
  isValidCompanionMode,
  kmToMiles,
  milesToKm,
  normalizeCountryCode,
  normalizeStateCode,
  normalizeText,
  parseTravelersEnv,
} from '../geo.js';

describe('geo and park helpers', () => {
  it('computes haversine distance accurately between Yosemite and Sequoia', () => {
    const dist = haversineKm(37.8651, -119.5383, 36.4864, -118.5658);
    expect(dist).toBeGreaterThan(165);
    expect(dist).toBeLessThan(185);
  });

  it('returns 0 for identical coordinates', () => {
    expect(haversineKm(51.4968, -115.9281, 51.4968, -115.9281)).toBe(0);
  });

  it('converts between km and miles', () => {
    expect(kmToMiles(400)).toBeCloseTo(248.55, 1);
    expect(milesToKm(250)).toBeCloseTo(402.34, 1);
  });

  it('normalizes text stripping accents and punctuation', () => {
    expect(normalizeText('Nááts’įhch’oh')).toContain('naats');
    expect(normalizeText('Québec!')).toBe('quebec');
    expect(normalizeText('  Grand   Canyon ')).toBe('grand canyon');
    expect(normalizeText(null)).toBe('');
  });

  it('normalizes country and state codes', () => {
    expect(normalizeCountryCode(' ca ')).toBe('CA');
    expect(normalizeStateCode(' us-ut ')).toBe('US-UT');
    expect(normalizeStateCode('   ')).toBeNull();
    expect(normalizeStateCode(undefined)).toBeNull();
  });

  it('infers season from ISO date', () => {
    expect(inferSeasonFromDate('2025-04-15')).toBe('Spring');
    expect(inferSeasonFromDate('2025-07-04')).toBe('Summer');
    expect(inferSeasonFromDate('2025-10-12')).toBe('Fall');
    expect(inferSeasonFromDate('2025-01-20')).toBe('Winter');
    expect(inferSeasonFromDate('2025-12-25')).toBe('Winter');
    expect(inferSeasonFromDate(null)).toBeNull();
    expect(inferSeasonFromDate('invalid')).toBeNull();
  });

  it('derives park status consistently', () => {
    expect(deriveParkStatus([], false)).toBe('unvisited');
    expect(deriveParkStatus([], true)).toBe('bucket_list');
    expect(deriveParkStatus([{ companions: 'solo_1' }], true)).toBe('solo');
    expect(
      deriveParkStatus([{ companions: 'solo_1' }, { companions: 'together' }], true),
    ).toBe('together');
  });

  it('parses travelers env and formats companion labels', () => {
    expect(parseTravelersEnv(undefined)).toEqual([]);
    expect(parseTravelersEnv('  ')).toEqual([]);
    expect(parseTravelersEnv('Alex')).toEqual(['Alex']);
    expect(parseTravelersEnv(' Alex , Jordan , , Sam ')).toEqual(['Alex', 'Jordan', 'Sam']);

    expect(isValidCompanionMode('together')).toBe(true);
    expect(isValidCompanionMode('solo_1')).toBe(true);
    expect(isValidCompanionMode('solo_12')).toBe(true);
    expect(isValidCompanionMode('solo_0')).toBe(false);
    expect(isValidCompanionMode('invalid')).toBe(false);

    expect(getCompanionLabel('together', [])).toBe('Visited');
    expect(getCompanionLabel('together', ['Alex'])).toBe('Visited');
    expect(getCompanionLabel('together', ['Alex', 'Jordan'])).toBe('Together');
    expect(getCompanionLabel('solo_1', ['Alex', 'Jordan'])).toBe('Alex (Solo)');
    expect(getCompanionLabel('solo_2', ['Alex', 'Jordan'])).toBe('Jordan (Solo)');
    expect(getCompanionLabel('solo_3', ['Alex', 'Jordan', 'Sam'])).toBe('Sam (Solo)');
    expect(getCompanionLabel('solo_4', ['Alex', 'Jordan'])).toBe('Traveler 4 (Solo)');
  });

  it('calculates inclusive visit days', () => {
    expect(calculateVisitDays(null, null)).toBe(0);
    expect(calculateVisitDays('2025-06-10', null)).toBe(1);
    expect(calculateVisitDays('2025-06-10', '2025-06-10')).toBe(1);
    expect(calculateVisitDays('2025-06-10', '2025-06-14')).toBe(5);
    expect(calculateVisitDays('2025-06-14', '2025-06-10')).toBe(1);
  });
});
