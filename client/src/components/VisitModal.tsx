import { useState } from 'react';
import {
  VISIT_SEASONS,
  inferSeasonFromDate,
  type AppConfig,
  type CompanionMode,
  type CreateVisitInput,
  type ParkVisit,
  type ParkWithVisits,
  type UpdateVisitInput,
  type VisitSeason,
} from '@national-park-tracker/shared';
import { Star, Trash2, Users, X } from 'lucide-react';

interface VisitModalProps {
  parks: ParkWithVisits[];
  initialPark: ParkWithVisits | null;
  editingVisit: ParkVisit | null;
  config: AppConfig;
  onSaveCreate: (parkId: string, input: CreateVisitInput) => Promise<void>;
  onSaveUpdate: (visitId: string, input: UpdateVisitInput) => Promise<void>;
  onDeleteVisit?: (visitId: string) => Promise<void>;
  onClose: () => void;
}

export function VisitModal({
  parks,
  initialPark,
  editingVisit,
  config,
  onSaveCreate,
  onSaveUpdate,
  onDeleteVisit,
  onClose,
}: VisitModalProps) {
  const [selectedParkId, setSelectedParkId] = useState<string>(
    editingVisit?.parkId ?? initialPark?.id ?? parks[0]?.id ?? '',
  );
  const [companions, setCompanions] = useState<CompanionMode>(
    editingVisit?.companions ?? 'together',
  );
  const [startDate, setStartDate] = useState<string>(
    editingVisit?.startDate ?? (editingVisit ? '' : new Date().toISOString().slice(0, 10)),
  );
  const [endDate, setEndDate] = useState<string>(editingVisit?.endDate ?? '');
  const [season, setSeason] = useState<VisitSeason | ''>(
    editingVisit?.season ?? inferSeasonFromDate(new Date().toISOString().slice(0, 10)) ?? '',
  );
  const [favoriteSpot, setFavoriteSpot] = useState<string>(editingVisit?.favoriteSpot ?? '');
  const [rating, setRating] = useState<number | null>(editingVisit?.rating ?? null);
  const [notes, setNotes] = useState<string>(editingVisit?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMultiTraveler = config.travelers.length >= 2;
  const activePark = parks.find((p) => p.id === selectedParkId) ?? initialPark;

  const handleStartDateChange = (nextDate: string) => {
    setStartDate(nextDate);
    if (nextDate) {
      const inferred = inferSeasonFromDate(nextDate);
      if (inferred) setSeason(inferred);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParkId) {
      setError('Please select a park.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload: CreateVisitInput = {
        companions: isMultiTraveler ? companions : 'together',
        startDate: startDate || null,
        endDate: endDate || null,
        season: season || null,
        favoriteSpot: favoriteSpot.trim(),
        rating,
        notes: notes.trim(),
      };
      if (editingVisit) {
        await onSaveUpdate(editingVisit.id, payload);
      } else {
        await onSaveCreate(selectedParkId, payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save trip.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingVisit || !onDeleteVisit) return;
    setSaving(true);
    try {
      await onDeleteVisit(editingVisit.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete trip.');
      setSaving(false);
    }
  };

  const companionOptions: Array<{ id: CompanionMode; label: string }> = [
    { id: 'together', label: 'Together' },
    ...config.travelers.map((name, idx) => ({
      id: `solo_${idx + 1}` as CompanionMode,
      label: `${name} (Solo)`,
    })),
  ];

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      data-testid="visit-modal"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {editingVisit ? 'Edit Trip Entry' : 'Log a Park Visit'}
            </h2>
            {activePark && (initialPark || editingVisit) && (
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {activePark.name} • {activePark.stateNames.join(', ') || activePark.countryName}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close visit modal"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {!initialPark && !editingVisit && (
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Park
              </label>
              <select
                value={selectedParkId}
                onChange={(e) => setSelectedParkId(e.target.value)}
                data-testid="visit-park-select"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              >
                {parks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.countryCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          {isMultiTraveler && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5" />
                Who Visited
              </div>
              <div className="flex flex-wrap gap-2">
                {companionOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`companions-${opt.id}`}
                    onClick={() => setCompanions(opt.id)}
                    className={`min-w-[96px] flex-1 rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
                      companions === opt.id
                        ? opt.id === 'together'
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                          : 'border-[var(--status-solo)] bg-[var(--status-solo)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Start Date
              </label>
              <input
                type="date"
                data-testid="visit-start-date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                End Date (optional)
              </label>
              <input
                type="date"
                data-testid="visit-end-date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Season
              </label>
              <select
                value={season}
                data-testid="visit-season"
                onChange={(e) => setSeason(e.target.value as VisitSeason | '')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              >
                <option value="">Unspecified</option>
                {VISIT_SEASONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Rating
              </label>
              <div className="flex h-[38px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n} stars`}
                    data-testid={`rating-${n}`}
                    onClick={() => setRating(rating === n ? null : n)}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        rating !== null && n <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[var(--text-muted)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Favorite Hike / Overlook / Spot
            </label>
            <input
              type="text"
              data-testid="visit-favorite-spot"
              value={favoriteSpot}
              onChange={(e) => setFavoriteSpot(e.target.value)}
              placeholder="e.g., Mist Trail, Angels Landing, Moraine Lake"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Trip Notes &amp; Memories
            </label>
            <textarea
              rows={3}
              data-testid="visit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Campground, wildlife sightings, weather, restaurants nearby..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {editingVisit && onDeleteVisit ? (
              <button
                type="button"
                data-testid="visit-delete-btn"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-500/10 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="visit-save-btn"
                disabled={saving}
                className="rounded-xl bg-[var(--brand-primary)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)] disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingVisit ? 'Save Changes' : 'Log Trip'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
