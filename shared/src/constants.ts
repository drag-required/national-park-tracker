export const PARK_DESIGNATIONS = [
  'National Park',
  'National Park Reserve',
  'Custom',
] as const;

export const PARK_STATUSES = ['together', 'solo', 'bucket_list', 'unvisited'] as const;

export const VISIT_SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'] as const;

export const PARK_REGIONS = [
  'Alaska',
  'Intermountain',
  'Midwest',
  'Northeast',
  'Pacific West',
  'Southeast',
  'Territories',
  'Western Canada',
  'Central Canada',
  'Atlantic Canada',
  'Northern Canada',
  'International',
] as const;

export const US_PARKS_TOTAL = 64;
export const CA_PARKS_TOTAL = 48;
export const NA_PARKS_TOTAL = 112;

export const DEFAULT_NEAR_ME_RADIUS_KM = 400;

export const DEFAULT_MAP_STYLE_LIGHT_URL =
  'https://tiles.openfreemap.org/styles/positron';
export const DEFAULT_MAP_STYLE_DARK_URL =
  'https://tiles.openfreemap.org/styles/dark';
