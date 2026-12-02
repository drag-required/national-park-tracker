import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldTopology from 'world-atlas/countries-110m.json';
import usStatesTopology from 'us-atlas/states-10m.json';
import subdivisionsData from '../data/subdivisions.geo.json';

export const US_FIPS_TO_STATE_CODE: Record<string, string> = {
  '01': 'US-AL',
  '02': 'US-AK',
  '04': 'US-AZ',
  '05': 'US-AR',
  '06': 'US-CA',
  '08': 'US-CO',
  '09': 'US-CT',
  '10': 'US-DE',
  '11': 'US-DC',
  '12': 'US-FL',
  '13': 'US-GA',
  '15': 'US-HI',
  '16': 'US-ID',
  '17': 'US-IL',
  '18': 'US-IN',
  '19': 'US-IA',
  '20': 'US-KS',
  '21': 'US-KY',
  '22': 'US-LA',
  '23': 'US-ME',
  '24': 'US-MD',
  '25': 'US-MA',
  '26': 'US-MI',
  '27': 'US-MN',
  '28': 'US-MS',
  '29': 'US-MO',
  '30': 'US-MT',
  '31': 'US-NE',
  '32': 'US-NV',
  '33': 'US-NH',
  '34': 'US-NJ',
  '35': 'US-NM',
  '36': 'US-NY',
  '37': 'US-NC',
  '38': 'US-ND',
  '39': 'US-OH',
  '40': 'US-OK',
  '41': 'US-OR',
  '42': 'US-PA',
  '44': 'US-RI',
  '45': 'US-SC',
  '46': 'US-SD',
  '47': 'US-TN',
  '48': 'US-TX',
  '49': 'US-UT',
  '50': 'US-VT',
  '51': 'US-VA',
  '53': 'US-WA',
  '54': 'US-WV',
  '55': 'US-WI',
  '56': 'US-WY',
  '72': 'PR',
};

export const ISO_NUMERIC_TO_ALPHA2: Record<string, string> = {
  '124': 'CA',
  '840': 'US',
};

let cachedCountries: GeoJSON.FeatureCollection | null = null;
let cachedUsStates: GeoJSON.FeatureCollection | null = null;
let cachedSubdivisions: GeoJSON.FeatureCollection | null = null;
let cachedStateCodes: Set<string> | null = null;

export function getCountriesGeoJson(): GeoJSON.FeatureCollection {
  if (cachedCountries) return cachedCountries;
  const topo = worldTopology as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const fc = feature(topo, topo.objects.countries) as GeoJSON.FeatureCollection;
  fc.features = fc.features
    .filter((f) => String(f.id ?? '') !== '010')
    .map((f) => {
      const numericId = String(f.id ?? '').padStart(3, '0');
      const alpha2 = ISO_NUMERIC_TO_ALPHA2[numericId] ?? '';
      return {
        ...f,
        properties: {
          ...(f.properties ?? {}),
          countryCode: alpha2,
        },
      };
    });
  cachedCountries = fc;
  return fc;
}

export function getUsStatesGeoJson(): GeoJSON.FeatureCollection {
  if (cachedUsStates) return cachedUsStates;
  const topo = usStatesTopology as unknown as Topology<{
    states: GeometryCollection<{ name?: string }>;
  }>;
  const fc = feature(topo, topo.objects.states) as GeoJSON.FeatureCollection;
  fc.features = fc.features.map((f) => {
    const fips = String(f.id ?? '').padStart(2, '0');
    const stateCode = US_FIPS_TO_STATE_CODE[fips] ?? '';
    return {
      ...f,
      properties: {
        ...(f.properties ?? {}),
        stateCode,
      },
    };
  });
  cachedUsStates = fc;
  return fc;
}

export function getSubdivisionsGeoJson(): GeoJSON.FeatureCollection {
  if (cachedSubdivisions) return cachedSubdivisions;
  const us = getUsStatesGeoJson();
  const extra = subdivisionsData as unknown as GeoJSON.FeatureCollection;
  cachedSubdivisions = {
    type: 'FeatureCollection',
    features: [...us.features, ...extra.features],
  };
  return cachedSubdivisions;
}

export function getAvailableStateCodes(): Set<string> {
  if (cachedStateCodes) return cachedStateCodes;
  const codes = new Set<string>();
  for (const f of getSubdivisionsGeoJson().features) {
    const code = String(f.properties?.stateCode ?? '');
    if (code) codes.add(code);
  }
  cachedStateCodes = codes;
  return codes;
}
