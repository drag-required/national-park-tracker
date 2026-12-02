import {
  CA_PARKS_TOTAL,
  NA_PARKS_TOTAL,
  US_PARKS_TOTAL,
  VISIT_SEASONS,
  calculateVisitDays,
  type StatsResponse,
} from '@national-park-tracker/shared';
import type { AppDatabase } from '../db/connection.js';
import { getAllParksWithVisits } from '../routes/parks.js';

export function computeStats(db: AppDatabase): StatsResponse {
  const parks = getAllParksWithVisits(db);

  const officialUs = parks.filter((p) => !p.isCustom && p.countryCode === 'US');
  const officialCa = parks.filter((p) => !p.isCustom && p.countryCode === 'CA');
  const customParks = parks.filter((p) => p.isCustom);

  const usTogetherCount = officialUs.filter((p) => p.status === 'together').length;
  const usAnyCount = officialUs.filter((p) => p.visitCount > 0).length;

  const caTogetherCount = officialCa.filter((p) => p.status === 'together').length;
  const caAnyCount = officialCa.filter((p) => p.visitCount > 0).length;

  const naTogetherCount = usTogetherCount + caTogetherCount;
  const naAnyCount = usAnyCount + caAnyCount;

  const customParksCount = customParks.length;
  const customTogetherCount = customParks.filter((p) => p.status === 'together').length;
  const bucketListCount = parks.filter((p) => p.bucketList).length;

  let totalTrips = 0;
  let togetherTrips = 0;
  let totalParkDays = 0;

  const seasonCounts = new Map<string, number>();
  for (const s of VISIT_SEASONS) seasonCounts.set(s, 0);
  seasonCounts.set('Unspecified', 0);

  const yearMap = new Map<string, { trips: number; togetherTrips: number }>();

  const regionMap = new Map<
    string,
    { region: string; countryCode: string; togetherCount: number; anyCount: number; totalCount: number }
  >();
  const stateMap = new Map<
    string,
    { code: string; name: string; countryCode: string; togetherCount: number; anyCount: number; totalCount: number }
  >();

  for (const park of parks) {
    for (const v of park.visits) {
      totalTrips += 1;
      if (v.companions === 'together') togetherTrips += 1;
      totalParkDays += calculateVisitDays(v.startDate, v.endDate);

      const sKey = v.season ?? 'Unspecified';
      seasonCounts.set(sKey, (seasonCounts.get(sKey) ?? 0) + 1);

      if (v.startDate && /^\d{4}/.test(v.startDate)) {
        const year = v.startDate.slice(0, 4);
        const existing = yearMap.get(year) ?? { trips: 0, togetherTrips: 0 };
        existing.trips += 1;
        if (v.companions === 'together') existing.togetherTrips += 1;
        yearMap.set(year, existing);
      }
    }

    if (!park.isCustom) {
      const regEntry = regionMap.get(park.region) ?? {
        region: park.region,
        countryCode: park.countryCode,
        togetherCount: 0,
        anyCount: 0,
        totalCount: 0,
      };
      regEntry.totalCount += 1;
      if (park.status === 'together') regEntry.togetherCount += 1;
      if (park.visitCount > 0) regEntry.anyCount += 1;
      regionMap.set(park.region, regEntry);
    }

    for (let i = 0; i < park.stateCodes.length; i += 1) {
      const code = park.stateCodes[i];
      const name = park.stateNames[i] ?? code;
      if (!code) continue;
      const stEntry = stateMap.get(code) ?? {
        code,
        name,
        countryCode: park.countryCode,
        togetherCount: 0,
        anyCount: 0,
        totalCount: 0,
      };
      stEntry.totalCount += 1;
      if (park.status === 'together') stEntry.togetherCount += 1;
      if (park.visitCount > 0) stEntry.anyCount += 1;
      stateMap.set(code, stEntry);
    }
  }

  const byStateProvince = [...stateMap.values()].sort((a, b) => {
    if (a.countryCode !== b.countryCode) return a.countryCode === 'US' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const statesVisitedTogetherCount = byStateProvince.filter(
    (s) => s.countryCode === 'US' && s.togetherCount > 0,
  ).length;
  const provincesVisitedTogetherCount = byStateProvince.filter(
    (s) => s.countryCode === 'CA' && s.togetherCount > 0,
  ).length;

  const byRegion = [...regionMap.values()].sort((a, b) => {
    if (a.countryCode !== b.countryCode) return a.countryCode === 'US' ? -1 : 1;
    return a.region.localeCompare(b.region);
  });

  const bySeason = [...seasonCounts.entries()]
    .filter(([season, trips]) => season !== 'Unspecified' || trips > 0)
    .map(([season, trips]) => ({ season, trips }));

  const byYear = [...yearMap.entries()]
    .sort(([yA], [yB]) => yA.localeCompare(yB))
    .map(([year, counts]) => ({
      year,
      trips: counts.trips,
      togetherTrips: counts.togetherTrips,
    }));

  const topRatedParks = parks
    .filter((p) => p.highestRating !== null)
    .sort((a, b) => {
      const rDiff = (b.highestRating ?? 0) - (a.highestRating ?? 0);
      if (rDiff !== 0) return rDiff;
      return b.visitCount - a.visitCount;
    })
    .slice(0, 6)
    .map((p) => ({
      parkId: p.id,
      name: p.name,
      countryCode: p.countryCode,
      rating: p.highestRating ?? 0,
      visitCount: p.visitCount,
    }));

  const mostVisitedParks = parks
    .filter((p) => p.visitCount > 0)
    .sort((a, b) => {
      if (b.visitCount !== a.visitCount) return b.visitCount - a.visitCount;
      return b.togetherVisitCount - a.togetherVisitCount;
    })
    .slice(0, 6)
    .map((p) => ({
      parkId: p.id,
      name: p.name,
      countryCode: p.countryCode,
      visitCount: p.visitCount,
      togetherVisitCount: p.togetherVisitCount,
    }));

  return {
    usTogetherCount,
    usAnyCount,
    usTotal: officialUs.length || US_PARKS_TOTAL,
    caTogetherCount,
    caAnyCount,
    caTotal: officialCa.length || CA_PARKS_TOTAL,
    naTogetherCount,
    naAnyCount,
    naTotal: (officialUs.length + officialCa.length) || NA_PARKS_TOTAL,
    customParksCount,
    customTogetherCount,
    bucketListCount,
    totalTrips,
    togetherTrips,
    totalParkDays,
    statesVisitedTogetherCount,
    provincesVisitedTogetherCount,
    byRegion,
    byStateProvince,
    bySeason,
    byYear,
    topRatedParks,
    mostVisitedParks,
  };
}
