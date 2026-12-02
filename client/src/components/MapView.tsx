import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  PARK_REGIONS,
  PARK_STATUSES,
  type AppConfig,
  type ParkStatus,
  type ParkWithVisits,
} from '@national-park-tracker/shared';
import { Crosshair, Eye, Layers, Plus } from 'lucide-react';
import { getSubdivisionsGeoJson } from '../utils/geoBoundaries';

interface MapViewProps {
  parks: ParkWithVisits[];
  config: AppConfig;
  theme: 'light' | 'dark';
  canEdit: boolean;
  onOpenParkDetail: (park: ParkWithVisits) => void;
  onLogVisit: (park: ParkWithVisits) => void;
  onToggleBucketList: (park: ParkWithVisits) => Promise<void>;
  onOpenCustomPark: () => void;
  onJumpToNearMe: (lat: number, lng: number) => void;
}

const SOURCE_SUBDIVISIONS = 'npt-subdivisions';
const SOURCE_PARKS = 'npt-parks';
const LAYER_SUBDIVISIONS_FILL = 'npt-subdivisions-fill';
const LAYER_SUBDIVISIONS_LINE = 'npt-subdivisions-line';
const LAYER_PARKS_UNVISITED = 'npt-parks-unvisited';
const LAYER_PARKS_ACTIVE = 'npt-parks-active';
const LAYER_PARKS_LABELS = 'npt-parks-labels';

const VIEWPORT_PRESETS: Array<{ label: string; center: [number, number]; zoom: number }> = [
  { label: 'North America', center: [-98, 46], zoom: 2.85 },
  { label: 'Lower 48', center: [-96, 39], zoom: 3.7 },
  { label: 'Canada', center: [-96, 58], zoom: 2.9 },
  { label: 'Alaska', center: [-152, 63], zoom: 4.1 },
  { label: 'Hawaii', center: [-156.5, 20.4], zoom: 6.5 },
  { label: 'Territories', center: [-110, 4], zoom: 1.9 },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emptyFc(): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

export function MapView({
  parks,
  config,
  theme,
  canEdit,
  onOpenParkDetail,
  onLogVisit,
  onToggleBucketList,
  onOpenCustomPark,
  onJumpToNearMe,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const activeStyleUrlRef = useRef<string>('');

  const [showStateShading, setShowStateShading] = useState(true);
  const [showUnvisited, setShowUnvisited] = useState(true);
  const [countryFilter, setCountryFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('');
  const [layersPanelOpen, setLayersPanelOpen] = useState(false);
  const [locating, setLocating] = useState(false);

  const isMultiTraveler = config.travelers.length >= 2;

  const filteredParks = useMemo(
    () =>
      parks.filter((p) => {
        if (countryFilter === 'CUSTOM') {
          if (!p.isCustom) return false;
        } else if (countryFilter && p.countryCode !== countryFilter) {
          return false;
        }
        if (statusFilter && p.status !== statusFilter) return false;
        if (regionFilter && p.region !== regionFilter) return false;
        return true;
      }),
    [parks, countryFilter, statusFilter, regionFilter],
  );

  const latestRef = useRef({
    parks,
    filteredParks,
    theme,
    canEdit,
    isMultiTraveler,
    showStateShading,
    showUnvisited,
    onOpenParkDetail,
    onLogVisit,
    onToggleBucketList,
  });
  latestRef.current = {
    parks,
    filteredParks,
    theme,
    canEdit,
    isMultiTraveler,
    showStateShading,
    showUnvisited,
    onOpenParkDetail,
    onLogVisit,
    onToggleBucketList,
  };

  const geoData = useMemo(() => {
    const parksById = new Map(parks.map((p) => [p.id, p]));

    // Determine state/province completion from all official parks
    const stateTotals = new Map<string, { total: number; together: number }>();
    for (const p of parks) {
      if (p.isCustom) continue;
      for (const code of p.stateCodes) {
        const entry = stateTotals.get(code) ?? { total: 0, together: 0 };
        entry.total += 1;
        if (p.status === 'together') entry.together += 1;
        stateTotals.set(code, entry);
      }
    }

    const allSubdivisions = getSubdivisionsGeoJson();
    const subdivisionsFc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: allSubdivisions.features.filter((f) => {
        const code = String(f.properties?.stateCode ?? '');
        const stats = stateTotals.get(code);
        return Boolean(stats && stats.total > 0 && stats.together >= stats.total);
      }),
    };

    const unvisitedFeatures: GeoJSON.Feature[] = [];
    const activeFeatures: GeoJSON.Feature[] = [];

    for (const p of filteredParks) {
      const feature: GeoJSON.Feature = {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
        properties: {
          parkId: p.id,
          name: p.name,
          status: p.status,
          visitLabel: p.visitCount > 1 ? String(p.visitCount) : '',
        },
      };
      if (p.status === 'unvisited') {
        unvisitedFeatures.push(feature);
      } else {
        activeFeatures.push(feature);
      }
    }

    return {
      parksById,
      subdivisionsFc,
      unvisitedFc: { type: 'FeatureCollection', features: unvisitedFeatures } as GeoJSON.FeatureCollection,
      activeFc: { type: 'FeatureCollection', features: activeFeatures } as GeoJSON.FeatureCollection,
    };
  }, [parks, filteredParks]);

  const geoDataRef = useRef(geoData);
  geoDataRef.current = geoData;

  const ensureAndSyncLayers = (map: maplibregl.Map) => {
    const state = latestRef.current;
    const data = geoDataRef.current;
    const hasGlyphs = Boolean(map.getStyle()?.glyphs);

    if (!map.getSource(SOURCE_SUBDIVISIONS)) {
      map.addSource(SOURCE_SUBDIVISIONS, { type: 'geojson', data: emptyFc() });
      map.addLayer({
        id: LAYER_SUBDIVISIONS_FILL,
        type: 'fill',
        source: SOURCE_SUBDIVISIONS,
        paint: {
          'fill-color': state.theme === 'dark' ? '#3d8b5b' : '#2d5a3d',
          'fill-opacity': state.theme === 'dark' ? 0.3 : 0.24,
        },
      });
      map.addLayer({
        id: LAYER_SUBDIVISIONS_LINE,
        type: 'line',
        source: SOURCE_SUBDIVISIONS,
        paint: {
          'line-color': state.theme === 'dark' ? '#63b380' : '#2d5a3d',
          'line-width': 1.2,
        },
      });
    }

    if (!map.getSource(`${SOURCE_PARKS}-unvisited`)) {
      map.addSource(`${SOURCE_PARKS}-unvisited`, { type: 'geojson', data: emptyFc() });
      map.addLayer({
        id: LAYER_PARKS_UNVISITED,
        type: 'circle',
        source: `${SOURCE_PARKS}-unvisited`,
        paint: {
          'circle-color': state.theme === 'dark' ? '#64748b' : '#78716c',
          'circle-radius': 5.5,
          'circle-stroke-color': state.theme === 'dark' ? '#111512' : '#f7f5f0',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.82,
        },
      });
    }

    if (!map.getSource(SOURCE_PARKS)) {
      map.addSource(SOURCE_PARKS, { type: 'geojson', data: emptyFc() });
      map.addLayer({
        id: LAYER_PARKS_ACTIVE,
        type: 'circle',
        source: SOURCE_PARKS,
        paint: {
          'circle-color': [
            'match',
            ['get', 'status'],
            'together',
            state.theme === 'dark' ? '#3d8b5b' : '#2d5a3d',
            'solo',
            '#d4942a',
            'bucket_list',
            '#c86d3b',
            '#78716c',
          ],
          'circle-radius': [
            'match',
            ['get', 'status'],
            'together',
            9,
            'solo',
            8.5,
            8,
          ],
          'circle-stroke-color': state.theme === 'dark' ? '#f2efe9' : '#ffffff',
          'circle-stroke-width': 2.2,
        },
      });

      if (hasGlyphs) {
        map.addLayer({
          id: LAYER_PARKS_LABELS,
          type: 'symbol',
          source: SOURCE_PARKS,
          layout: {
            'text-field': ['get', 'visitLabel'],
            'text-size': 10,
            'text-allow-overlap': true,
          },
          paint: {
            'text-color': '#ffffff',
          },
        });
      }
    }

    (map.getSource(SOURCE_SUBDIVISIONS) as maplibregl.GeoJSONSource | undefined)?.setData(
      state.showStateShading ? data.subdivisionsFc : emptyFc(),
    );
    (map.getSource(`${SOURCE_PARKS}-unvisited`) as maplibregl.GeoJSONSource | undefined)?.setData(
      state.showUnvisited ? data.unvisitedFc : emptyFc(),
    );
    (map.getSource(SOURCE_PARKS) as maplibregl.GeoJSONSource | undefined)?.setData(data.activeFc);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialStyle =
      theme === 'dark' ? config.mapStyleDarkUrl : config.mapStyleLightUrl;
    activeStyleUrlRef.current = initialStyle;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: [-98, 46],
      zoom: 2.85,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    const openPopupForPark = (park: ParkWithVisits, coords: [number, number]) => {
      popupRef.current?.remove();

      const statusLabels: Record<ParkStatus, { text: string; color: string }> = {
        together: {
          text: latestRef.current.isMultiTraveler ? 'Visited Together' : 'Visited',
          color: '#2d5a3d',
        },
        solo: { text: 'Solo Visit', color: '#d4942a' },
        bucket_list: { text: 'Bucket List', color: '#c86d3b' },
        unvisited: { text: 'Not Visited', color: '#6b7280' },
      };
      const badge = statusLabels[park.status];

      const html = `
        <div style="min-width:220px;max-width:265px;font-family:inherit;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;padding-right:20px;">
            <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:${badge.color}22;color:${badge.color};">
              ${escapeHtml(badge.text)}
            </span>
            <span style="font-size:11px;opacity:0.75;">${escapeHtml(park.countryCode)}${park.visitCount > 0 ? ` • ${park.visitCount} trip${park.visitCount > 1 ? 's' : ''}` : ''}</span>
          </div>
          <div style="font-size:14px;font-weight:800;line-height:1.25;margin-bottom:2px;">
            ${escapeHtml(park.name)}
          </div>
          <div style="font-size:11px;opacity:0.75;margin-bottom:8px;">
            ${escapeHtml(park.stateNames.join(', ') || park.countryName)}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${
              latestRef.current.canEdit
                ? `<button type="button" data-action="log-visit" style="flex:1;padding:6px 10px;border-radius:8px;border:none;background:#2d5a3d;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">+ Log Visit</button>`
                : ''
            }
            <button type="button" data-action="details" style="padding:6px 10px;border-radius:8px;border:1px solid #d1d5db;background:transparent;color:inherit;font-size:11px;font-weight:700;cursor:pointer;">Details</button>
            ${
              latestRef.current.canEdit
                ? `<button type="button" data-action="bucket" style="padding:6px 10px;border-radius:8px;border:1px solid #c86d3b;background:${park.bucketList ? '#c86d3b' : 'transparent'};color:${park.bucketList ? '#fff' : '#c86d3b'};font-size:11px;font-weight:700;cursor:pointer;">${park.bucketList ? 'Saved' : 'Bucket'}</button>`
                : ''
            }
          </div>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
        .setLngLat(coords)
        .setHTML(html)
        .addTo(map);
      popupRef.current = popup;

      const el = popup.getElement();
      el.querySelector('[data-action="log-visit"]')?.addEventListener('click', () => {
        popup.remove();
        latestRef.current.onLogVisit(park);
      });
      el.querySelector('[data-action="details"]')?.addEventListener('click', () => {
        popup.remove();
        latestRef.current.onOpenParkDetail(park);
      });
      el.querySelector('[data-action="bucket"]')?.addEventListener('click', () => {
        popup.remove();
        void latestRef.current.onToggleBucketList(park);
      });
    };

    const handleLayerClick = (e: maplibregl.MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const parkId = String(feature?.properties?.parkId ?? '');
      const park = geoDataRef.current.parksById.get(parkId);
      if (!park) return;
      const coords =
        feature?.geometry.type === 'Point'
          ? (feature.geometry.coordinates as [number, number])
          : ([park.longitude, park.latitude] as [number, number]);
      openPopupForPark(park, coords);
    };

    map.on('style.load', () => {
      ensureAndSyncLayers(map);
    });

    map.on('click', LAYER_PARKS_ACTIVE, handleLayerClick);
    map.on('click', LAYER_PARKS_UNVISITED, handleLayerClick);

    for (const layerId of [LAYER_PARKS_ACTIVE, LAYER_PARKS_UNVISITED]) {
      map.on('mouseenter', layerId, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layerId, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const targetStyle = theme === 'dark' ? config.mapStyleDarkUrl : config.mapStyleLightUrl;
    if (activeStyleUrlRef.current !== targetStyle) {
      activeStyleUrlRef.current = targetStyle;
      map.setStyle(targetStyle);
      return;
    }

    if (map.isStyleLoaded()) {
      ensureAndSyncLayers(map);
    }
  }, [theme, config.mapStyleDarkUrl, config.mapStyleLightUrl, geoData, showStateShading, showUnvisited]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 6.5 });
      },
      () => {
        setLocating(false);
        onJumpToNearMe(37.8651, -119.5383);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="relative h-full w-full overflow-hidden" data-testid="map-view">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Quick-Jump Viewport Bar */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 p-1 shadow-md backdrop-blur-sm">
          {VIEWPORT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => mapRef.current?.flyTo({ center: preset.center, zoom: preset.zoom })}
              className="shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="map-layers-toggle"
          onClick={() => setLayersPanelOpen((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] shadow-md backdrop-blur-sm hover:border-[var(--brand-primary)]"
        >
          <Layers className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
          Filters &amp; Layers
        </button>
      </div>

      {/* Layers & Filter Drawer */}
      {layersPanelOpen && (
        <div
          data-testid="map-layers-panel"
          className="absolute right-3 top-14 z-20 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/96 p-4 shadow-xl backdrop-blur-sm"
        >
          <div className="space-y-3 text-xs">
            <div className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Layers
            </div>
            <label className="flex items-center justify-between font-semibold">
              <span>Shade Completed States/Provinces</span>
              <input
                type="checkbox"
                checked={showStateShading}
                onChange={(e) => setShowStateShading(e.target.checked)}
                className="h-4 w-4 accent-[var(--brand-primary)]"
              />
            </label>
            <label className="flex items-center justify-between font-semibold">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Show Unvisited Parks
              </span>
              <input
                type="checkbox"
                checked={showUnvisited}
                onChange={(e) => setShowUnvisited(e.target.checked)}
                className="h-4 w-4 accent-[var(--brand-primary)]"
              />
            </label>

            <div className="border-t border-[var(--border-subtle)] pt-3 font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Filters
            </div>
            <select
              aria-label="Country filter"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Countries</option>
              <option value="US">United States (64)</option>
              <option value="CA">Canada (48)</option>
              <option value="CUSTOM">Custom Parks</option>
            </select>

            <select
              aria-label="Status filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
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
                        : 'Unvisited'}
                </option>
              ))}
            </select>

            <select
              aria-label="Region filter"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Regions</option>
              {PARK_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-11 left-3 z-10 hidden max-w-[calc(100%-96px)] flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-3 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur-sm sm:flex">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-primary)]" />
          {isMultiTraveler ? 'Together' : 'Visited'}
        </span>
        {isMultiTraveler && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--status-solo)]" />
            Solo
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-accent)]" />
          Bucket List
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-stone-500" />
          Unvisited
        </span>
        <span className="h-3 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] border border-[#2d5a3d] bg-[#2d5a3d]/30 dark:border-[#63b380] dark:bg-[#3d8b5b]/35" />
          State Complete
        </span>
      </div>

      {/* Floating Bottom-Right Actions */}
      <div className="absolute bottom-[84px] right-3 z-10 flex flex-col gap-2">
        <button
          type="button"
          title="Center on my location"
          onClick={handleLocateMe}
          disabled={locating}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-md hover:border-[var(--brand-primary)]"
        >
          <Crosshair className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
        </button>

        {canEdit && (
          <button
            type="button"
            data-testid="map-add-custom-btn"
            title="Add Custom Park"
            onClick={onOpenCustomPark}
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white shadow-lg hover:bg-[var(--brand-deep)]"
          >
            <Plus className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
