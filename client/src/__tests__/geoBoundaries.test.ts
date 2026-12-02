import { describe, expect, it } from 'vitest';
import { getAvailableStateCodes, getSubdivisionsGeoJson } from '../utils/geoBoundaries';

describe('geoBoundaries', () => {
  it('loads all US states and Canadian provinces/territories', () => {
    const codes = getAvailableStateCodes();
    expect(codes.has('US-CA')).toBe(true);
    expect(codes.has('US-AK')).toBe(true);
    expect(codes.has('US-HI')).toBe(true);
    expect(codes.has('US-UT')).toBe(true);
    expect(codes.has('CA-AB')).toBe(true);
    expect(codes.has('CA-BC')).toBe(true);
    expect(codes.has('CA-ON')).toBe(true);
    expect(codes.has('CA-QC')).toBe(true);
    expect(codes.has('CA-YT')).toBe(true);
    expect(codes.has('CA-NT')).toBe(true);
    expect(codes.has('CA-NU')).toBe(true);
    expect(codes.has('CA-PE')).toBe(true);

    const fc = getSubdivisionsGeoJson();
    expect(fc.features.length).toBeGreaterThan(60);
  });
});
