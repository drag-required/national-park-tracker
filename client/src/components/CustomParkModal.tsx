import { useState } from 'react';
import {
  PARK_REGIONS,
  type CreateCustomParkInput,
  type GeocodeCandidate,
  type ParkRegion,
} from '@national-park-tracker/shared';
import { Search, X } from 'lucide-react';
import { api } from '../api/client';

interface CustomParkModalProps {
  onCreate: (input: CreateCustomParkInput) => Promise<void>;
  onClose: () => void;
}

export function CustomParkModal({ onCreate, onClose }: CustomParkModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [countryName, setCountryName] = useState('United States');
  const [stateCode, setStateCode] = useState('');
  const [stateName, setStateName] = useState('');
  const [region, setRegion] = useState<ParkRegion>('International');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [bucketList, setBucketList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePlaceSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await api.geocodeSearch(searchQuery.trim());
      setCandidates(res.items);
    } catch {
      setCandidates([]);
    } finally {
      setSearching(false);
    }
  };

  const applyCandidate = (c: GeocodeCandidate) => {
    if (!name.trim()) {
      setName(c.displayName.split(',')[0]?.trim() ?? c.displayName);
    }
    setCountryCode(c.countryCode);
    setCountryName(c.countryName);
    setStateCode(c.stateCode ?? '');
    setStateName(c.stateName ?? '');
    setLatitude(c.latitude.toFixed(4));
    setLongitude(c.longitude.toFixed(4));
    if (c.countryCode !== 'US' && c.countryCode !== 'CA') {
      setRegion('International');
    }
    setCandidates([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!name.trim()) {
      setError('Park name is required.');
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setError('Valid latitude and longitude are required.');
      return;
    }

    setSaving(true);
    try {
      await onCreate({
        name: name.trim(),
        designation: 'Custom',
        countryCode: countryCode.trim().toUpperCase(),
        countryName: countryName.trim(),
        stateCodes: stateCode.trim() ? [stateCode.trim().toUpperCase()] : [],
        stateNames: stateName.trim() ? [stateName.trim()] : [],
        region,
        latitude: lat,
        longitude: lng,
        officialUrl: officialUrl.trim() || null,
        bucketList,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create park.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      data-testid="custom-park-modal"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Add Custom Park</h2>
          <button
            type="button"
            aria-label="Close custom park modal"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Add international national parks, national monuments, or favorite state parks.
        </p>

        {/* Place auto-fill */}
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handlePlaceSearch();
              }
            }}
            placeholder="Search place to auto-fill coordinates..."
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
          />
          <button
            type="button"
            disabled={searching}
            onClick={() => void handlePlaceSearch()}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-bold hover:border-[var(--brand-primary)]"
          >
            <Search className="h-3.5 w-3.5" />
            {searching ? '...' : 'Find'}
          </button>
        </div>

        {candidates.length > 0 && (
          <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {candidates.map((c, idx) => (
              <button
                key={`${c.displayName}-${idx}`}
                type="button"
                onClick={() => applyCandidate(c)}
                className="block w-full border-b border-[var(--border-subtle)] px-3 py-2 text-left text-xs last:border-b-0 hover:bg-[var(--bg-elevated)]"
              >
                <div className="font-semibold text-[var(--text-primary)]">{c.displayName}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {c.latitude.toFixed(3)}, {c.longitude.toFixed(3)}
                </div>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Park Name
            </label>
            <input
              type="text"
              data-testid="custom-park-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Torres del Paine National Park"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Country Code
              </label>
              <input
                type="text"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                placeholder="CL"
                maxLength={3}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm uppercase outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Country Name
              </label>
              <input
                type="text"
                value={countryName}
                onChange={(e) => setCountryName(e.target.value)}
                placeholder="Chile"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                State / Province Code
              </label>
              <input
                type="text"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                placeholder="Optional (e.g., US-UT)"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm uppercase outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Region
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as ParkRegion)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              >
                {PARK_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Latitude
              </label>
              <input
                type="number"
                step="any"
                data-testid="custom-park-lat"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="-50.9423"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Longitude
              </label>
              <input
                type="number"
                step="any"
                data-testid="custom-park-lng"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="-73.4068"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Official Website (optional)
            </label>
            <input
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={bucketList}
              onChange={(e) => setBucketList(e.target.checked)}
              className="h-4 w-4 accent-[var(--brand-accent)]"
            />
            Add to Bucket List
          </label>

          {error && (
            <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="custom-park-save-btn"
              disabled={saving}
              className="rounded-xl bg-[var(--brand-primary)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-deep)] disabled:opacity-60"
            >
              {saving ? 'Adding...' : 'Add Park'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
