import { useState } from 'react';
import {
  calculateVisitDays,
  getCompanionLabel,
  type AppConfig,
  type ParkVisit,
  type ParkWithVisits,
} from '@national-park-tracker/shared';
import {
  Bookmark,
  Calendar,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';

interface ParkDetailModalProps {
  park: ParkWithVisits;
  config: AppConfig;
  canEdit: boolean;
  onLogVisit: (park: ParkWithVisits) => void;
  onEditVisit: (park: ParkWithVisits, visit: ParkVisit) => void;
  onToggleBucketList: (park: ParkWithVisits, notes?: string) => Promise<void>;
  onDeleteCustomPark: (park: ParkWithVisits) => Promise<void>;
  onClose: () => void;
}

export function ParkDetailModal({
  park,
  config,
  canEdit,
  onLogVisit,
  onEditVisit,
  onToggleBucketList,
  onDeleteCustomPark,
  onClose,
}: ParkDetailModalProps) {
  const [bucketNotes, setBucketNotes] = useState(park.bucketListNotes);
  const [savingBucket, setSavingBucket] = useState(false);
  const isMultiTraveler = config.travelers.length >= 2;

  const statusBadge = {
    together: {
      label: isMultiTraveler ? 'Visited Together' : 'Visited',
      cls: 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]',
    },
    solo: {
      label: 'Solo Visit',
      cls: 'bg-[var(--status-solo)]/15 text-[var(--status-solo)]',
    },
    bucket_list: {
      label: 'Bucket List',
      cls: 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]',
    },
    unvisited: {
      label: 'Not Visited Yet',
      cls: 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
    },
  }[park.status];

  const companionLabel = (c: ParkVisit['companions']) => getCompanionLabel(c, config.travelers);

  const handleSaveBucketNotes = async () => {
    setSavingBucket(true);
    try {
      await onToggleBucketList({ ...park, bucketList: !park.bucketList ? false : true }, bucketNotes);
    } finally {
      setSavingBucket(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      data-testid="park-detail-modal"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
              {park.code && (
                <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                  {park.code}
                </span>
              )}
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {park.designation}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
              {park.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {park.stateNames.join(', ') || park.countryName} ({park.region})
              </span>
              {park.establishedYear && <span>Est. {park.establishedYear}</span>}
              {park.areaSqKm && (
                <span>{Math.round(park.areaSqKm * 0.386102).toLocaleString()} sq mi</span>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Close park details"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              data-testid="detail-log-visit-btn"
              onClick={() => onLogVisit(park)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)]"
            >
              <Plus className="h-4 w-4" />
              Log a Trip
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              data-testid="detail-bucket-btn"
              onClick={() => void onToggleBucketList(park, bucketNotes)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                park.bucketList
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[var(--brand-accent)]'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${park.bucketList ? 'fill-current' : ''}`} />
              {park.bucketList ? 'On Bucket List' : 'Add to Bucket List'}
            </button>
          )}

          {park.officialUrl && (
            <a
              href={park.officialUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
            >
              Official Guide
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Bucket list notes */}
        {(park.bucketList || bucketNotes) && canEdit && (
          <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-accent)]">
              Wishlist / Trip Idea Notes
            </div>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={bucketNotes}
                onChange={(e) => setBucketNotes(e.target.value)}
                placeholder="Best season to go, trails to hike, where to stay..."
                className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs outline-none focus:border-[var(--brand-accent)]"
              />
              {park.bucketList && bucketNotes !== park.bucketListNotes && (
                <button
                  type="button"
                  disabled={savingBucket}
                  onClick={() => void handleSaveBucketNotes()}
                  className="rounded-xl bg-[var(--brand-accent)] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Save
                </button>
              )}
            </div>
          </div>
        )}

        {/* Visit History */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Trip History ({park.visitCount})
            </h3>
          </div>

          {park.visits.length === 0 ? (
            <div className="mt-2 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-center text-xs text-[var(--text-muted)]">
              No trips logged for {park.name} yet.
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              {park.visits.map((v) => {
                const days = calculateVisitDays(v.startDate, v.endDate);
                return (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            v.companions === 'together'
                              ? 'bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]'
                              : 'bg-[var(--status-solo)]/15 text-[var(--status-solo)]'
                          }`}
                        >
                          {companionLabel(v.companions)}
                        </span>

                        {v.startDate && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                            <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            {v.startDate}
                            {v.endDate && v.endDate !== v.startDate ? ` → ${v.endDate}` : ''}
                            {days > 1 ? ` (${days}d)` : ''}
                          </span>
                        )}

                        {v.season && (
                          <span className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                            {v.season}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {v.rating !== null && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-500">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {v.rating}
                          </span>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            aria-label="Edit trip"
                            onClick={() => onEditVisit(park, v)}
                            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {v.favoriteSpot && (
                      <div className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                        Favorite spot: <span className="font-normal">{v.favoriteSpot}</span>
                      </div>
                    )}
                    {v.notes && (
                      <p className="mt-1 whitespace-pre-line text-xs text-[var(--text-muted)]">
                        {v.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {park.isCustom && canEdit && (
          <div className="mt-5 flex justify-end border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => void onDeleteCustomPark(park)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Custom Park
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
