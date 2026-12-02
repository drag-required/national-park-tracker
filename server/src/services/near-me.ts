import {
  DEFAULT_NEAR_ME_RADIUS_KM,
  haversineKm,
  kmToMiles,
  normalizeCountryCode,
  normalizeStateCode,
  normalizeText,
  type NearMeResponse,
  type NearbyPark,
  type ParkWithVisits,
} from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import { getAllParksWithVisits } from '../routes/parks.js';
import type { GeocodeService } from './geocode.js';

function parkMatchesState(
  park: ParkWithVisits,
  stateCode: string | null,
  stateName: string | null,
  countryCode: string,
): boolean {
  const normStateCode = normalizeStateCode(stateCode);
  if (normStateCode && park.stateCodes.some((c) => normalizeStateCode(c) === normStateCode)) {
    return true;
  }
  const normStateName = normalizeText(stateName);
  if (
    normStateName &&
    normalizeCountryCode(park.countryCode) === normalizeCountryCode(countryCode) &&
    park.stateNames.some((n) => normalizeText(n) === normStateName)
  ) {
    return true;
  }
  return false;
}

export async function buildNearMeResponse(
  db: AppDatabase,
  geocodeService: GeocodeService,
  lat: number,
  lng: number,
  radiusKm = DEFAULT_NEAR_ME_RADIUS_KM,
): Promise<NearMeResponse> {
  const detectedLocation = await geocodeService.reverse(lat, lng);
  const allParks = getAllParksWithVisits(db);

  const withDistance: NearbyPark[] = allParks
    .map((park) => {
      const distanceKm = Math.round(haversineKm(lat, lng, park.latitude, park.longitude) * 10) / 10;
      const distanceMiles = Math.round(kmToMiles(distanceKm) * 10) / 10;
      return {
        park,
        distanceKm,
        distanceMiles,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const inStateParks = withDistance.filter((entry) =>
    parkMatchesState(
      entry.park,
      detectedLocation.stateCode,
      detectedLocation.stateName,
      detectedLocation.countryCode,
    ),
  );

  const effectiveRadius = Number.isFinite(radiusKm) && radiusKm >= 0 ? radiusKm : DEFAULT_NEAR_ME_RADIUS_KM;
  const nearbyParks =
    effectiveRadius === 0
      ? withDistance.slice(0, 10)
      : withDistance.filter((entry) => entry.distanceKm <= effectiveRadius).slice(0, 30);

  return {
    detectedLocation,
    radiusKm: effectiveRadius,
    inStateParks,
    nearbyParks,
  };
}
