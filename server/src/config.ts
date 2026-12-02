import path from 'node:path';
import {
  DEFAULT_MAP_STYLE_DARK_URL,
  DEFAULT_MAP_STYLE_LIGHT_URL,
  parseTravelersEnv,
} from '@national-park-tracker/shared';

export interface ServerConfig {
  port: number;
  dataDir: string;
  dbPath: string;
  appTitle: string;
  adminPassword: string;
  publicReadOnly: boolean;
  travelers: string[];
  sessionSecret: string;
  mapStyleLightUrl: string;
  mapStyleDarkUrl: string;
  nominatimUrl: string;
  nominatimDisabled: boolean;
  staticDir: string;
}

function parseBool(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value.trim() === '') return defaultValue;
  return value.trim().toLowerCase() !== 'false' && value.trim() !== '0';
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const dataDir = path.resolve(overrides.dataDir ?? process.env.DATA_DIR ?? './data');
  const port = overrides.port ?? Number.parseInt(process.env.PORT ?? '3001', 10);
  const staticDir =
    overrides.staticDir ??
    process.env.STATIC_DIR ??
    path.resolve(import.meta.dirname, '../../client/dist');

  return {
    port: Number.isFinite(port) ? port : 3001,
    dataDir,
    dbPath: overrides.dbPath ?? path.join(dataDir, 'parks.db'),
    appTitle: overrides.appTitle ?? (process.env.APP_TITLE?.trim() || 'National Park Tracker'),
    adminPassword: overrides.adminPassword ?? process.env.ADMIN_PASSWORD ?? '',
    publicReadOnly:
      overrides.publicReadOnly ?? parseBool(process.env.PUBLIC_READONLY, true),
    travelers: overrides.travelers ?? parseTravelersEnv(process.env.TRAVELERS),
    sessionSecret: overrides.sessionSecret ?? process.env.SESSION_SECRET ?? '',
    mapStyleLightUrl:
      overrides.mapStyleLightUrl ??
      (process.env.MAP_STYLE_LIGHT_URL?.trim() || DEFAULT_MAP_STYLE_LIGHT_URL),
    mapStyleDarkUrl:
      overrides.mapStyleDarkUrl ??
      (process.env.MAP_STYLE_DARK_URL?.trim() || DEFAULT_MAP_STYLE_DARK_URL),
    nominatimUrl:
      overrides.nominatimUrl ??
      (process.env.NOMINATIM_URL?.trim() || 'https://nominatim.openstreetmap.org'),
    nominatimDisabled:
      overrides.nominatimDisabled ?? parseBool(process.env.NOMINATIM_DISABLED, false),
    staticDir,
  };
}
