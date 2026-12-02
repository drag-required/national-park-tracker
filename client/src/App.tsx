import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_MAP_STYLE_DARK_URL,
  DEFAULT_MAP_STYLE_LIGHT_URL,
  type AppConfig,
  type AuthStatus,
  type CreateCustomParkInput,
  type CreateVisitInput,
  type ParkVisit,
  type ParkWithVisits,
  type StatsResponse,
  type UpdateVisitInput,
} from '@national-park-tracker/shared';
import {
  BarChart3,
  Compass,
  Lock,
  Map as MapIcon,
  Moon,
  Settings,
  Sun,
  Trees,
} from 'lucide-react';
import { api } from './api/client';
import { CustomParkModal } from './components/CustomParkModal';
import { LoginGate } from './components/LoginGate';
import { MapView } from './components/MapView';
import { NearMeView } from './components/NearMeView';
import { ParkDetailModal } from './components/ParkDetailModal';
import { ParksView } from './components/ParksView';
import { SettingsModal } from './components/SettingsModal';
import { StatsView } from './components/StatsView';
import { VisitModal } from './components/VisitModal';
import { useTheme } from './hooks/useTheme';

type ActiveTab = 'map' | 'near-me' | 'parks' | 'stats';

export default function App() {
  const { preference, setPreference, resolved: theme, toggleDark } = useTheme();

  const [tab, setTab] = useState<ActiveTab>('map');
  const [config, setConfig] = useState<AppConfig>({
    appTitle: 'National Park Tracker',
    authEnabled: false,
    publicReadOnly: true,
    mapStyleLightUrl: DEFAULT_MAP_STYLE_LIGHT_URL,
    mapStyleDarkUrl: DEFAULT_MAP_STYLE_DARK_URL,
    travelers: [],
  });
  const [auth, setAuth] = useState<AuthStatus>({
    authEnabled: false,
    publicReadOnly: true,
    authenticated: true,
    canEdit: true,
  });

  const [parks, setParks] = useState<ParkWithVisits[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [booting, setBooting] = useState(true);

  const [detailParkId, setDetailParkId] = useState<string | null>(null);
  const [visitModalState, setVisitModalState] = useState<{
    park: ParkWithVisits | null;
    visit: ParkVisit | null;
  } | null>(null);
  const [customParkOpen, setCustomParkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nearMeInitialCoords, setNearMeInitialCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const refreshData = useCallback(async () => {
    const [parksRes, statsRes] = await Promise.all([api.getParks(), api.getStats()]);
    setParks(parksRes.items);
    setStats(statsRes);
  }, []);

  const refreshSessionAndData = useCallback(async () => {
    const [cfg, authState] = await Promise.all([api.getConfig(), api.getAuthStatus()]);
    setConfig(cfg);
    setAuth(authState);
    document.title = cfg.appTitle;

    if (!authState.authEnabled || authState.publicReadOnly || authState.authenticated) {
      await refreshData();
    }
  }, [refreshData]);

  useEffect(() => {
    refreshSessionAndData()
      .catch(() => {
        showToast('Failed to load initial data from server.');
      })
      .finally(() => setBooting(false));
  }, [refreshSessionAndData, showToast]);

  const handleCreateVisit = async (parkId: string, input: CreateVisitInput) => {
    const res = await api.createVisit(parkId, input);
    await refreshData();
    showToast(`Logged trip to ${res.park.name}`);
  };

  const handleUpdateVisit = async (visitId: string, input: UpdateVisitInput) => {
    const res = await api.updateVisit(visitId, input);
    await refreshData();
    showToast(`Updated trip for ${res.park.name}`);
  };

  const handleDeleteVisit = async (visitId: string) => {
    await api.deleteVisit(visitId);
    await refreshData();
    showToast('Deleted trip entry');
  };

  const handleToggleBucketList = async (park: ParkWithVisits, notes?: string) => {
    const nextBucket = !park.bucketList;
    await api.updatePark(park.id, {
      bucketList: nextBucket,
      ...(notes !== undefined ? { bucketListNotes: notes } : {}),
    });
    await refreshData();
    showToast(
      nextBucket
        ? `Added ${park.name} to Bucket List`
        : `Removed ${park.name} from Bucket List`,
    );
  };

  const handleCreateCustomPark = async (input: CreateCustomParkInput) => {
    const res = await api.createCustomPark(input);
    await refreshData();
    showToast(`Added ${res.item.name}`);
  };

  const handleDeleteCustomPark = async (park: ParkWithVisits) => {
    await api.deletePark(park.id);
    setDetailParkId(null);
    await refreshData();
    showToast(`Deleted ${park.name}`);
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
        Mapping North America&apos;s National Parks...
      </div>
    );
  }

  if (auth.authEnabled && !auth.publicReadOnly && !auth.authenticated) {
    return <LoginGate appTitle={config.appTitle} onSuccess={refreshSessionAndData} />;
  }

  const detailPark = detailParkId ? parks.find((p) => p.id === detailParkId) ?? null : null;

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof MapIcon }> = [
    { id: 'map', label: 'Map', icon: MapIcon },
    { id: 'near-me', label: 'Near Me', icon: Compass },
    { id: 'parks', label: 'Parks', icon: Trees },
    { id: 'stats', label: 'Stats', icon: BarChart3 },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop / Top Header */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-xs">
            <Trees className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight sm:text-base">
              {config.appTitle}
            </h1>
            <div className="hidden text-[11px] text-[var(--text-muted)] sm:block">
              {stats?.usTogetherCount ?? 0}/{stats?.usTotal ?? 64} US •{' '}
              {stats?.caTogetherCount ?? 0}/{stats?.caTotal ?? 48} Canada
            </div>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          {auth.authEnabled && !auth.authenticated && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300"
            >
              <Lock className="h-3 w-3" />
              Read-only
            </button>
          )}

          <button
            type="button"
            aria-label="Toggle dark mode"
            onClick={toggleDark}
            className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            aria-label="Open settings"
            data-testid="open-settings-btn"
            onClick={() => setSettingsOpen(true)}
            className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 overflow-y-auto">
        {tab === 'map' && (
          <MapView
            parks={parks}
            config={config}
            theme={theme}
            canEdit={auth.canEdit}
            onOpenParkDetail={(park) => setDetailParkId(park.id)}
            onLogVisit={(park) => setVisitModalState({ park, visit: null })}
            onToggleBucketList={(park) => handleToggleBucketList(park)}
            onOpenCustomPark={() => setCustomParkOpen(true)}
            onJumpToNearMe={(lat, lng) => {
              setNearMeInitialCoords({ lat, lng });
              setTab('near-me');
            }}
          />
        )}

        {tab === 'near-me' && (
          <NearMeView
            initialCoords={nearMeInitialCoords}
            canEdit={auth.canEdit}
            onLogVisit={(park) => setVisitModalState({ park, visit: null })}
            onOpenParkDetail={(park) => setDetailParkId(park.id)}
          />
        )}

        {tab === 'parks' && (
          <ParksView
            parks={parks}
            config={config}
            canEdit={auth.canEdit}
            onOpenParkDetail={(park) => setDetailParkId(park.id)}
            onLogVisit={(park) => setVisitModalState({ park, visit: null })}
            onEditVisit={(park, visit) => setVisitModalState({ park, visit })}
            onToggleBucketList={(park) => handleToggleBucketList(park)}
            onOpenCustomPark={() => setCustomParkOpen(true)}
          />
        )}

        {tab === 'stats' && <StatsView stats={stats} config={config} />}
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        className="z-30 grid h-16 shrink-0 grid-cols-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {detailPark && (
        <ParkDetailModal
          park={detailPark}
          config={config}
          canEdit={auth.canEdit}
          onLogVisit={(park) => setVisitModalState({ park, visit: null })}
          onEditVisit={(park, visit) => setVisitModalState({ park, visit })}
          onToggleBucketList={handleToggleBucketList}
          onDeleteCustomPark={handleDeleteCustomPark}
          onClose={() => setDetailParkId(null)}
        />
      )}

      {visitModalState && (
        <VisitModal
          parks={parks}
          initialPark={visitModalState.park}
          editingVisit={visitModalState.visit}
          config={config}
          onSaveCreate={handleCreateVisit}
          onSaveUpdate={handleUpdateVisit}
          onDeleteVisit={handleDeleteVisit}
          onClose={() => setVisitModalState(null)}
        />
      )}

      {customParkOpen && (
        <CustomParkModal
          onCreate={handleCreateCustomPark}
          onClose={() => setCustomParkOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          themePreference={preference}
          onChangeTheme={setPreference}
          auth={auth}
          onAuthChanged={refreshSessionAndData}
          onImportDone={refreshData}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[1100] -translate-x-1/2 rounded-2xl bg-[var(--brand-deep)] px-4 py-2 text-xs font-bold text-white shadow-xl md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
