import { useEffect, useState } from 'react';
import {
  DEFAULT_NEAR_ME_RADIUS_KM,
  type GeocodeCandidate,
  type NearMeResponse,
  type NearbyPark,
  type ParkWithVisits,
} from '@national-park-tracker/shared';
import { Compass, MapPin, Navigation, Plus, Search } from 'lucide-react';
import { api } from '../api/client';

interface NearMeViewProps {
  initialCoords: { lat: number; lng: number } | null;
  canEdit: boolean;
  onLogVisit: (park: ParkWithVisits) => void;
  onOpenParkDetail: (park: ParkWithVisits) => void;
}

const RADIUS_OPTIONS = [
  { label: '100 mi', km: 161 },
  { label: '250 mi', km: DEFAULT_NEAR_ME_RADIUS_KM },
  { label: '500 mi', km: 805 },
  { label: 'Nearest 10', km: 0 },
];

export function NearMeView({
  initialCoords,
  canEdit,
  onLogVisit,
  onOpenParkDetail,
}: NearMeViewProps) {
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_NEAR_ME_RADIUS_KM);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(initialCoords);
  const [result, setResult] = useState<NearMeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  const isInsecureRemote =
    typeof window !== 'undefined' &&
    window.location.protocol === 'http:' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  useEffect(() => {
    if (!coords) return;
    let active = true;
    setLoading(true);
    api
      .getNearMe(coords.lat, coords.lng, radiusKm)
      .then((res) => {
        if (active) setResult(res);
      })
      .catch((err) => {
        if (active) setGeoError(err instanceof Error ? err.message : 'Lookup failed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [coords, radiusKm]);

  const handleUseGps = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser. Search a city or park below.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        setLoading(false);
        setGeoError(
          err.message ||
            'Could not access phone GPS. Use the manual city or park search below.',
        );
      },
      { enableHighAccuracy: true, timeout: 9000 },
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.geocodeSearch(query.trim());
      setCandidates(res.items);
      if (res.items.length === 1) {
        setCoords({ lat: res.items[0].latitude, lng: res.items[0].longitude });
        setCandidates([]);
      }
    } finally {
      setSearching(false);
    }
  };

  const renderParkRow = (entry: NearbyPark) => {
    const { park, distanceMiles } = entry;
    const badge = {
      together: { text: 'Together', cls: 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]' },
      solo: { text: 'Solo', cls: 'bg-[var(--status-solo)]/15 text-[var(--status-solo)]' },
      bucket_list: { text: 'Bucket List', cls: 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' },
      unvisited: { text: 'Unvisited', cls: 'bg-[var(--bg-elevated)] text-[var(--text-muted)]' },
    }[park.status];

    return (
      <div
        key={park.id}
        className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-xs"
      >
        <button
          type="button"
          onClick={() => onOpenParkDetail(park)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
              {badge.text}
            </span>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              {distanceMiles.toFixed(0)} mi away
            </span>
          </div>
          <div className="mt-1 truncate text-sm font-bold text-[var(--text-primary)]">
            {park.name}
          </div>
          <div className="truncate text-xs text-[var(--text-muted)]">
            {park.stateNames.join(', ') || park.countryName} • {park.visitCount} trip
            {park.visitCount === 1 ? '' : 's'}
          </div>
        </button>

        {canEdit && (
          <button
            type="button"
            onClick={() => onLogVisit(park)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--brand-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Visit
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 pb-24" data-testid="near-me-view">
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <Compass className="h-5 w-5 text-[var(--brand-primary)]" />
              Parks Near Me
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Find national parks in your current state/province or within driving distance.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseGps}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)] disabled:opacity-60"
          >
            <Navigation className="h-3.5 w-3.5" />
            {loading ? 'Locating...' : 'Use Phone GPS'}
          </button>
        </div>

        {isInsecureRemote && (
          <div className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Browser GPS requires HTTPS on remote hosts. Search a city, airport, or park below!
          </div>
        )}

        <form onSubmit={handleSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              data-testid="near-me-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, state, or park (e.g., Moab, UT or Calgary)..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>
          <button
            type="submit"
            data-testid="near-me-search-btn"
            disabled={searching}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-bold hover:border-[var(--brand-primary)]"
          >
            {searching ? '...' : 'Search'}
          </button>
        </form>

        {candidates.length > 0 && (
          <div className="mt-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {candidates.map((c, idx) => (
              <button
                key={`${c.displayName}-${idx}`}
                type="button"
                onClick={() => {
                  setCoords({ lat: c.latitude, lng: c.longitude });
                  setCandidates([]);
                }}
                className="block w-full border-b border-[var(--border-subtle)] px-3 py-2 text-left text-xs last:border-b-0 hover:bg-[var(--bg-elevated)]"
              >
                <span className="font-semibold text-[var(--text-primary)]">{c.displayName}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {RADIUS_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setRadiusKm(opt.km)}
              className={`rounded-xl px-3 py-1 text-xs font-bold ${
                radiusKm === opt.km
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {geoError && (
          <div className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
            {geoError}
          </div>
        )}
      </div>

      {result && (
        <>
          <div className="flex items-center gap-2 px-1 text-xs font-semibold text-[var(--text-muted)]">
            <MapPin className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
            <span>
              Location: <strong className="text-[var(--text-primary)]">{result.detectedLocation.displayName}</strong>
            </span>
          </div>

          {result.inStateParks.length > 0 && (
            <section className="space-y-2">
              <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                In {result.detectedLocation.stateName ?? result.detectedLocation.stateCode} (
                {result.inStateParks.length})
              </h3>
              <div className="space-y-2">{result.inStateParks.map(renderParkRow)}</div>
            </section>
          )}

          <section className="space-y-2">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {radiusKm === 0 ? '10 Closest Parks' : `Parks Within ${Math.round(radiusKm * 0.621371)} mi`} (
              {result.nearbyParks.length})
            </h3>
            {result.nearbyParks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                No parks within this radius. Try expanding to 500 mi or Nearest 10.
              </div>
            ) : (
              <div className="space-y-2">{result.nearbyParks.map(renderParkRow)}</div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
