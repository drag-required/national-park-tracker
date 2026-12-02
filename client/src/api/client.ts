import type {
  AppConfig,
  AuthStatus,
  CreateCustomParkInput,
  CreateVisitInput,
  GeocodeCandidate,
  ImportMode,
  ImportResult,
  NearMeResponse,
  ParkVisit,
  ParkWithVisits,
  StatsResponse,
  UpdateParkInput,
  UpdateVisitInput,
} from '@national-park-tracker/shared';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body && typeof init.body === 'string' && !init.headers
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json errors
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const api = {
  getConfig: () => requestJson<AppConfig>('/api/config'),
  getAuthStatus: () => requestJson<AuthStatus>('/api/auth/status'),
  login: (password: string) =>
    requestJson<{ ok: boolean; authenticated: boolean; canEdit: boolean }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }),
  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getParks: () => requestJson<{ items: ParkWithVisits[] }>('/api/parks'),
  createCustomPark: (input: CreateCustomParkInput) =>
    requestJson<{ item: ParkWithVisits }>('/api/parks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  updatePark: (id: string, input: UpdateParkInput) =>
    requestJson<{ item: ParkWithVisits }>(`/api/parks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  deletePark: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/parks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createVisit: (parkId: string, input: CreateVisitInput) =>
    requestJson<{ item: ParkVisit; park: ParkWithVisits }>(
      `/api/parks/${encodeURIComponent(parkId)}/visits`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    ),
  updateVisit: (visitId: string, input: UpdateVisitInput) =>
    requestJson<{ item: ParkVisit; park: ParkWithVisits }>(
      `/api/visits/${encodeURIComponent(visitId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    ),
  deleteVisit: (visitId: string) =>
    requestJson<{ ok: boolean; park: ParkWithVisits }>(
      `/api/visits/${encodeURIComponent(visitId)}`,
      { method: 'DELETE' },
    ),

  getNearMe: (lat: number, lng: number, radiusKm: number) =>
    requestJson<NearMeResponse>(
      `/api/near-me?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&radiusKm=${encodeURIComponent(radiusKm)}`,
    ),
  geocodeSearch: (q: string) =>
    requestJson<{ items: GeocodeCandidate[] }>(`/api/geocode/search?q=${encodeURIComponent(q)}`),

  getStats: () => requestJson<StatsResponse>('/api/stats'),

  importData: (format: 'json' | 'csv', mode: ImportMode, body: string) =>
    requestJson<ImportResult>(`/api/import/${format}?mode=${mode}`, {
      method: 'POST',
      headers: {
        'Content-Type': format === 'json' ? 'application/json' : 'text/csv',
      },
      body,
    }),
};
