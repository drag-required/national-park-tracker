import { useMemo, useState } from 'react';
import {
  PARK_REGIONS,
  PARK_STATUSES,
  calculateVisitDays,
  getCompanionLabel,
  normalizeText,
  type AppConfig,
  type ParkVisit,
  type ParkWithVisits,
} from '@national-park-tracker/shared';
import { Bookmark, Calendar, MapPin, Pencil, Plus, Search, Star } from 'lucide-react';

interface ParksViewProps {
  parks: ParkWithVisits[];
  config: AppConfig;
  canEdit: boolean;
  onOpenParkDetail: (park: ParkWithVisits) => void;
  onLogVisit: (park: ParkWithVisits) => void;
  onEditVisit: (park: ParkWithVisits, visit: ParkVisit) => void;
  onToggleBucketList: (park: ParkWithVisits) => Promise<void>;
  onOpenCustomPark: () => void;
}

export function ParksView({
  parks,
  config,
  canEdit,
  onOpenParkDetail,
  onLogVisit,
  onEditVisit,
  onToggleBucketList,
  onOpenCustomPark,
}: ParksViewProps) {
  const [subTab, setSubTab] = useState<'directory' | 'logbook'>('directory');
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [companionFilter, setCompanionFilter] = useState('');
  const isMultiTraveler = config.travelers.length >= 2;

  const filteredParks = useMemo(() => {
    const q = normalizeText(search);
    return parks.filter((p) => {
      if (countryFilter === 'CUSTOM') {
        if (!p.isCustom) return false;
      } else if (countryFilter && p.countryCode !== countryFilter) {
        return false;
      }
      if (statusFilter && p.status !== statusFilter) return false;
      if (regionFilter && p.region !== regionFilter) return false;
      if (q) {
        const hay = normalizeText(
          [p.name, p.code, ...p.stateNames, ...p.stateCodes, p.region, p.countryName]
            .filter(Boolean)
            .join(' '),
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [parks, search, countryFilter, statusFilter, regionFilter]);

  const logbookEntries = useMemo(() => {
    const q = normalizeText(search);
    const rows: Array<{ park: ParkWithVisits; visit: ParkVisit }> = [];
    for (const p of parks) {
      if (countryFilter === 'CUSTOM' && !p.isCustom) continue;
      if (countryFilter && countryFilter !== 'CUSTOM' && p.countryCode !== countryFilter) continue;
      if (regionFilter && p.region !== regionFilter) continue;

      for (const v of p.visits) {
        if (companionFilter && v.companions !== companionFilter) continue;
        if (q) {
          const hay = normalizeText(
            [p.name, ...p.stateNames, v.favoriteSpot, v.notes, v.season]
              .filter(Boolean)
              .join(' '),
          );
          if (!hay.includes(q)) continue;
        }
        rows.push({ park: p, visit: v });
      }
    }
    return rows.sort((a, b) => {
      const dA = a.visit.startDate ?? '';
      const dB = b.visit.startDate ?? '';
      if (dA !== dB) return dB.localeCompare(dA);
      return b.visit.createdAt.localeCompare(a.visit.createdAt);
    });
  }, [parks, search, countryFilter, regionFilter, companionFilter]);

  const companionLabel = (c: ParkVisit['companions']) => getCompanionLabel(c, config.travelers);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 pb-24" data-testid="parks-view">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="inline-flex rounded-2xl bg-[var(--bg-elevated)] p-1">
          <button
            type="button"
            data-testid="subtab-directory"
            onClick={() => setSubTab('directory')}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
              subTab === 'directory'
                ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Parks Directory ({filteredParks.length})
          </button>
          <button
            type="button"
            data-testid="subtab-logbook"
            onClick={() => setSubTab('logbook')}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
              subTab === 'logbook'
                ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Trip Logbook ({logbookEntries.length})
          </button>
        </div>

        {canEdit && (
          <button
            type="button"
            data-testid="parks-add-custom-btn"
            onClick={onOpenCustomPark}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Custom Park
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            data-testid="parks-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={subTab === 'directory' ? 'Search parks or states...' : 'Search trips or trails...'}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--brand-primary)]"
          />
        </div>

        <select
          aria-label="Filter by country"
          data-testid="parks-country-filter"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--brand-primary)]"
        >
          <option value="">All Countries</option>
          <option value="US">United States (64)</option>
          <option value="CA">Canada (48)</option>
          <option value="CUSTOM">Custom Parks</option>
        </select>

        {subTab === 'directory' ? (
          <select
            aria-label="Filter by status"
            data-testid="parks-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="">All Statuses</option>
            {PARK_STATUSES.filter((s) => s !== 'solo' || isMultiTraveler || statusFilter === 'solo').map((s) => (
              <option key={s} value={s}>
                {s === 'together'
                  ? isMultiTraveler
                    ? 'Visited Together'
                    : 'Visited'
                  : s === 'solo'
                    ? 'Solo Visit Only'
                    : s === 'bucket_list'
                      ? 'Bucket List'
                      : 'Not Visited'}
              </option>
            ))}
          </select>
        ) : isMultiTraveler ? (
          <select
            aria-label="Filter by companions"
            value={companionFilter}
            onChange={(e) => setCompanionFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="">All Trips</option>
            <option value="together">Together</option>
            {config.travelers.map((name, idx) => (
              <option key={`${idx}-${name}`} value={`solo_${idx + 1}`}>
                {name} (Solo)
              </option>
            ))}
          </select>
        ) : null}

        <select
          aria-label="Filter by region"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--brand-primary)]"
        >
          <option value="">All Regions</option>
          {PARK_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {subTab === 'directory' ? (
        filteredParks.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
            No parks match your current filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredParks.map((park) => {
              const badge = {
                together: {
                  text: isMultiTraveler ? 'Together' : 'Visited',
                  cls: 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]',
                },
                solo: {
                  text: 'Solo',
                  cls: 'bg-[var(--status-solo)]/15 text-[var(--status-solo)]',
                },
                bucket_list: {
                  text: 'Bucket List',
                  cls: 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]',
                },
                unvisited: {
                  text: 'Unvisited',
                  cls: 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
                },
              }[park.status];

              return (
                <div
                  key={park.id}
                  data-testid={`park-card-${park.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition-colors hover:border-[var(--brand-primary)]/60"
                >
                  <button
                    type="button"
                    onClick={() => onOpenParkDetail(park)}
                    className="text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.text}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        {park.highestRating !== null && (
                          <span className="inline-flex items-center gap-0.5 text-amber-500">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {park.highestRating}
                          </span>
                        )}
                        <span>{park.countryCode}</span>
                      </div>
                    </div>

                    <h3 className="mt-2 text-sm font-extrabold text-[var(--text-primary)]">
                      {park.name}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {park.stateNames.join(', ') || park.countryName}
                      </span>
                    </div>
                  </button>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {park.visitCount > 0
                        ? `${park.visitCount} trip${park.visitCount > 1 ? 's' : ''}`
                        : park.region}
                    </span>

                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Toggle bucket list for ${park.name}`}
                          data-testid={`bucket-toggle-${park.id}`}
                          onClick={() => void onToggleBucketList(park)}
                          className={`rounded-lg p-1.5 transition-colors ${
                            park.bucketList
                              ? 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${park.bucketList ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          data-testid={`log-visit-${park.id}`}
                          onClick={() => onLogVisit(park)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--brand-deep)]"
                        >
                          <Plus className="h-3 w-3" />
                          Trip
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : logbookEntries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
          No trips logged yet. Pick any park to log your first adventure!
        </div>
      ) : (
        <div className="space-y-3">
          {logbookEntries.map(({ park, visit }) => {
            const days = calculateVisitDays(visit.startDate, visit.endDate);
            return (
              <div
                key={visit.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenParkDetail(park)}
                      className="text-left text-sm font-extrabold text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                    >
                      {park.name}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          visit.companions === 'together'
                            ? 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]'
                            : 'bg-[var(--status-solo)]/15 text-[var(--status-solo)]'
                        }`}
                      >
                        {companionLabel(visit.companions)}
                      </span>
                      {visit.startDate && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                          <Calendar className="h-3.5 w-3.5" />
                          {visit.startDate}
                          {visit.endDate && visit.endDate !== visit.startDate
                            ? ` → ${visit.endDate}`
                            : ''}
                          {days > 1 ? ` (${days}d)` : ''}
                        </span>
                      )}
                      {visit.season && (
                        <span className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                          {visit.season}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {visit.rating !== null && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-500">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {visit.rating}
                      </span>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        aria-label="Edit trip entry"
                        onClick={() => onEditVisit(park, visit)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {visit.favoriteSpot && (
                  <div className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                    Favorite spot: <span className="font-normal">{visit.favoriteSpot}</span>
                  </div>
                )}
                {visit.notes && (
                  <p className="mt-1 whitespace-pre-line text-xs text-[var(--text-muted)]">
                    {visit.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
