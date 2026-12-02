import type { AppConfig, StatsResponse } from '@national-park-tracker/shared';
import { Award, CalendarDays, Compass, HeartHandshake, Star, Trees } from 'lucide-react';

interface StatsViewProps {
  stats: StatsResponse | null;
  config?: AppConfig;
}

export function StatsView({ stats, config }: StatsViewProps) {
  if (!stats) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[var(--text-muted)]">
        Loading park stats...
      </div>
    );
  }

  const isMultiTraveler = (config?.travelers.length ?? 0) >= 2;
  const pct = (part: number, total: number) =>
    total > 0 ? Math.round((part / total) * 100) : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 pb-24" data-testid="stats-view">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
            <span>US Parks {isMultiTraveler ? 'Together' : 'Visited'}</span>
            <Trees className="h-4 w-4 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]" data-testid="stat-us-together">
            {stats.usTogetherCount} <span className="text-sm font-semibold text-[var(--text-muted)]">/ {stats.usTotal}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--brand-primary)]"
              style={{ width: `${pct(stats.usTogetherCount, stats.usTotal)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {isMultiTraveler
              ? `${stats.usAnyCount} visited incl. solo (${pct(stats.usTogetherCount, stats.usTotal)}%)`
              : `${pct(stats.usTogetherCount, stats.usTotal)}% complete`}
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
            <span>Canada {isMultiTraveler ? 'Together' : 'Visited'}</span>
            <Compass className="h-4 w-4 text-[var(--brand-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]" data-testid="stat-ca-together">
            {stats.caTogetherCount} <span className="text-sm font-semibold text-[var(--text-muted)]">/ {stats.caTotal}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--brand-accent)]"
              style={{ width: `${pct(stats.caTogetherCount, stats.caTotal)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {isMultiTraveler
              ? `${stats.caAnyCount} visited incl. solo (${pct(stats.caTogetherCount, stats.caTotal)}%)`
              : `${pct(stats.caTogetherCount, stats.caTotal)}% complete`}
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
            <span>North America</span>
            <HeartHandshake className="h-4 w-4 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats.naTogetherCount} <span className="text-sm font-semibold text-[var(--text-muted)]">/ {stats.naTotal}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--brand-primary)]"
              style={{ width: `${pct(stats.naTogetherCount, stats.naTotal)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {stats.bucketListCount} on bucket list
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
            <span>Trips &amp; Days</span>
            <CalendarDays className="h-4 w-4 text-[var(--status-solo)]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {stats.totalTrips} <span className="text-sm font-semibold text-[var(--text-muted)]">trips</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
            {isMultiTraveler ? `${stats.togetherTrips} together • ` : ''}
            {stats.totalParkDays} park days
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {stats.statesVisitedTogetherCount} US states • {stats.provincesVisitedTogetherCount} CA prov/terr
          </div>
        </div>
      </div>

      {/* Regions & Seasons */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
            Completion by Region{isMultiTraveler ? ' (Together)' : ''}
          </h3>
          <div className="mt-3 space-y-2.5">
            {stats.byRegion.map((item) => (
              <div key={item.region} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {item.region}{' '}
                    <span className="text-[10px] text-[var(--text-muted)]">({item.countryCode})</span>
                  </span>
                  <span className="font-bold text-[var(--text-muted)]">
                    {item.togetherCount} / {item.totalCount}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand-primary)]"
                    style={{ width: `${pct(item.togetherCount, item.totalCount)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Trips by Season</h3>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {stats.bySeason.map((s) => (
                <div
                  key={s.season}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-center"
                >
                  <div className="text-lg font-extrabold text-[var(--text-primary)]">{s.trips}</div>
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">{s.season}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Trips by Year</h3>
            {stats.byYear.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Log dated trips to see your yearly adventure timeline.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {stats.byYear.map((y) => (
                  <div key={y.year} className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">{y.year}</span>
                    <span className="text-[var(--text-muted)]">
                      {y.trips} trip{y.trips === 1 ? '' : 's'}
                      {isMultiTraveler ? ` (${y.togetherTrips} together)` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {(stats.topRatedParks.length > 0 || stats.mostVisitedParks.length > 0) && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <Star className="h-3.5 w-3.5 text-amber-500" />
                    Top Rated
                  </h4>
                  <div className="mt-2 space-y-1.5">
                    {stats.topRatedParks.map((p) => (
                      <div key={p.parkId} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-semibold">{p.name}</span>
                        <span className="shrink-0 font-bold text-amber-500">{p.rating}★</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <Award className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                    Most Revisited
                  </h4>
                  <div className="mt-2 space-y-1.5">
                    {stats.mostVisitedParks.map((p) => (
                      <div key={p.parkId} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-semibold">{p.name}</span>
                        <span className="shrink-0 font-bold text-[var(--text-muted)]">
                          {p.visitCount}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* State & Province Completion Grid */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
          State &amp; Province Progress{isMultiTraveler ? ' (Together)' : ''}
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {stats.byStateProvince.map((s) => {
            const complete = s.togetherCount >= s.totalCount;
            const started = s.togetherCount > 0;
            return (
              <div
                key={s.code}
                className={`rounded-2xl border p-2.5 text-xs ${
                  complete
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)]/12'
                    : started
                      ? 'border-[var(--brand-primary)]/40 bg-[var(--bg-canvas)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-bold text-[var(--text-primary)]">{s.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                    {s.code.replace(/^(US|CA)-/, '')}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>
                    {s.togetherCount} / {s.totalCount}
                  </span>
                  {complete && (
                    <span className="font-bold text-[var(--brand-primary)]">Complete</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
