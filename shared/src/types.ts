import type {
  PARK_DESIGNATIONS,
  PARK_REGIONS,
  PARK_STATUSES,
  VISIT_SEASONS,
} from './constants.js';

export type ParkDesignation = (typeof PARK_DESIGNATIONS)[number];
export type CompanionMode = 'together' | `solo_${number}`;
export type ParkStatus = (typeof PARK_STATUSES)[number];
export type VisitSeason = (typeof VISIT_SEASONS)[number];
export type ParkRegion = (typeof PARK_REGIONS)[number];

export interface ParkRecord {
  id: string;
  code: string | null;
  name: string;
  designation: ParkDesignation;
  countryCode: string;
  countryName: string;
  stateCodes: string[];
  stateNames: string[];
  region: ParkRegion;
  latitude: number;
  longitude: number;
  establishedYear: number | null;
  areaSqKm: number | null;
  officialUrl: string | null;
  isCustom: boolean;
  bucketList: boolean;
  bucketListNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ParkVisit {
  id: string;
  parkId: string;
  companions: CompanionMode;
  startDate: string | null;
  endDate: string | null;
  season: VisitSeason | null;
  favoriteSpot: string;
  rating: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ParkWithVisits extends ParkRecord {
  visits: ParkVisit[];
  status: ParkStatus;
  visitCount: number;
  togetherVisitCount: number;
  soloVisitCount: number;
  latestVisitDate: string | null;
  highestRating: number | null;
}

export interface CreateCustomParkInput {
  name: string;
  designation?: ParkDesignation;
  code?: string | null;
  countryCode: string;
  countryName: string;
  stateCodes?: string[];
  stateNames?: string[];
  region?: ParkRegion;
  latitude: number;
  longitude: number;
  establishedYear?: number | null;
  areaSqKm?: number | null;
  officialUrl?: string | null;
  bucketList?: boolean;
  bucketListNotes?: string;
}

export interface UpdateParkInput {
  name?: string;
  designation?: ParkDesignation;
  code?: string | null;
  countryCode?: string;
  countryName?: string;
  stateCodes?: string[];
  stateNames?: string[];
  region?: ParkRegion;
  latitude?: number;
  longitude?: number;
  establishedYear?: number | null;
  areaSqKm?: number | null;
  officialUrl?: string | null;
  bucketList?: boolean;
  bucketListNotes?: string;
}

export interface CreateVisitInput {
  companions: CompanionMode;
  startDate?: string | null;
  endDate?: string | null;
  season?: VisitSeason | null;
  favoriteSpot?: string;
  rating?: number | null;
  notes?: string;
}

export interface UpdateVisitInput {
  companions?: CompanionMode;
  startDate?: string | null;
  endDate?: string | null;
  season?: VisitSeason | null;
  favoriteSpot?: string;
  rating?: number | null;
  notes?: string;
}

export interface DetectedLocation {
  latitude: number;
  longitude: number;
  city: string | null;
  stateCode: string | null;
  stateName: string | null;
  countryCode: string;
  countryName: string;
  displayName: string;
  source: 'nominatim' | 'cache' | 'offline-fallback';
}

export interface NearbyPark {
  park: ParkWithVisits;
  distanceKm: number;
  distanceMiles: number;
}

export interface NearMeResponse {
  detectedLocation: DetectedLocation;
  radiusKm: number;
  inStateParks: NearbyPark[];
  nearbyParks: NearbyPark[];
}

export interface GeocodeCandidate {
  displayName: string;
  city: string | null;
  stateCode: string | null;
  stateName: string | null;
  countryCode: string;
  countryName: string;
  latitude: number;
  longitude: number;
  source: 'nominatim' | 'cache' | 'local';
}

export interface RegionProgressItem {
  region: string;
  countryCode: string;
  togetherCount: number;
  anyCount: number;
  totalCount: number;
}

export interface StateProvinceProgressItem {
  code: string;
  name: string;
  countryCode: string;
  togetherCount: number;
  anyCount: number;
  totalCount: number;
}

export interface SeasonCountItem {
  season: string;
  trips: number;
}

export interface YearTimelineItem {
  year: string;
  trips: number;
  togetherTrips: number;
}

export interface TopRatedParkItem {
  parkId: string;
  name: string;
  countryCode: string;
  rating: number;
  visitCount: number;
}

export interface MostVisitedParkItem {
  parkId: string;
  name: string;
  countryCode: string;
  visitCount: number;
  togetherVisitCount: number;
}

export interface StatsResponse {
  usTogetherCount: number;
  usAnyCount: number;
  usTotal: number;
  caTogetherCount: number;
  caAnyCount: number;
  caTotal: number;
  naTogetherCount: number;
  naAnyCount: number;
  naTotal: number;
  customParksCount: number;
  customTogetherCount: number;
  bucketListCount: number;
  totalTrips: number;
  togetherTrips: number;
  totalParkDays: number;
  statesVisitedTogetherCount: number;
  provincesVisitedTogetherCount: number;
  byRegion: RegionProgressItem[];
  byStateProvince: StateProvinceProgressItem[];
  bySeason: SeasonCountItem[];
  byYear: YearTimelineItem[];
  topRatedParks: TopRatedParkItem[];
  mostVisitedParks: MostVisitedParkItem[];
}

export interface AppConfig {
  appTitle: string;
  authEnabled: boolean;
  publicReadOnly: boolean;
  mapStyleLightUrl: string;
  mapStyleDarkUrl: string;
  travelers: string[];
}

export interface AuthStatus {
  authEnabled: boolean;
  publicReadOnly: boolean;
  authenticated: boolean;
  canEdit: boolean;
}

export type ImportMode = 'merge' | 'replace';

export interface ImportResult {
  mode: ImportMode;
  addedParks: number;
  addedVisits: number;
  updatedBucketList: number;
  skipped: number;
  totalVisitsAfter: number;
}
