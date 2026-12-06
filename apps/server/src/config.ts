import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  DEFAULT_MAX_CONNECTIONS_PER_IP,
  DEFAULT_MAX_GLOBES,
  DEFAULT_MAX_SPECTATORS,
  DEFAULT_MAX_TOTAL_CONNECTIONS,
  DEFAULT_MAX_USERS_PER_GLOBE,
} from '@snowglobe/shared';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(__dirname, '../../../.env');

if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

export interface ServerConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  publicUrl: string;
  allowedOrigins: string[];
  requireOrigin: boolean;
  trustProxy: boolean | number;
  maxUsersPerGlobe: number;
  maxGlobes: number;
  maxSpectators: number;
  maxTotalConnections: number;
  maxConnectionsPerIp: number;
  wsJoinTimeoutMs: number;
  wsHeartbeatIntervalMs: number;
  wsMaxBufferedBytes: number;
  wsHardKillBufferedBytes: number;
  httpRateLimitMax: number;
  httpRateLimitWindowMs: number;
  billboardsPath: string;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseNodeEnv(value: string | undefined): ServerConfig['nodeEnv'] {
  if (value === 'production' || value === 'test') {
    return value;
  }
  return 'development';
}

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseAllowedOrigins(rawList: string | undefined, fallbackPublicUrl: string): string[] {
  const candidates = (rawList ?? '')
    .split(',')
    .map((s) => normalizeOrigin(s))
    .filter((s): s is string => s !== null);

  if (candidates.length > 0) {
    return Array.from(new Set(candidates));
  }

  const fallbackOrigin = normalizeOrigin(fallbackPublicUrl);
  return fallbackOrigin ? [fallbackOrigin] : ['http://localhost:5173'];
}

function parseTrustProxy(
  raw: string | undefined,
  nodeEnv: ServerConfig['nodeEnv'],
): boolean | number {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) {
    return nodeEnv === 'production' ? 1 : false;
  }
  if (trimmed === 'true') return true;
  if (trimmed === 'false' || trimmed === '0') return false;
  const hops = Number.parseInt(trimmed, 10);
  return Number.isFinite(hops) && hops > 0 ? hops : false;
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const nodeEnv = overrides.nodeEnv ?? parseNodeEnv(process.env.NODE_ENV);
  const publicUrl = overrides.publicUrl ?? (process.env.PUBLIC_URL?.trim() || 'http://localhost:5173');

  const base: ServerConfig = {
    nodeEnv,
    port: parseNonNegativeInt(process.env.PORT, 3001),
    publicUrl,
    allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS, publicUrl),
    requireOrigin: nodeEnv === 'production',
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY, nodeEnv),
    maxUsersPerGlobe: parsePositiveInt(
      process.env.MAX_USERS_PER_GLOBE,
      DEFAULT_MAX_USERS_PER_GLOBE,
    ),
    maxGlobes: parsePositiveInt(process.env.MAX_GLOBES, DEFAULT_MAX_GLOBES),
    maxSpectators: parsePositiveInt(process.env.MAX_SPECTATORS, DEFAULT_MAX_SPECTATORS),
    maxTotalConnections: parsePositiveInt(
      process.env.MAX_TOTAL_CONNECTIONS,
      DEFAULT_MAX_TOTAL_CONNECTIONS,
    ),
    maxConnectionsPerIp: parsePositiveInt(
      process.env.MAX_CONNECTIONS_PER_IP,
      DEFAULT_MAX_CONNECTIONS_PER_IP,
    ),
    wsJoinTimeoutMs: parsePositiveInt(process.env.WS_JOIN_TIMEOUT_MS, 10_000),
    wsHeartbeatIntervalMs: parsePositiveInt(process.env.WS_HEARTBEAT_INTERVAL_MS, 25_000),
    wsMaxBufferedBytes: 64 * 1024,
    wsHardKillBufferedBytes: 256 * 1024,
    httpRateLimitMax: parsePositiveInt(process.env.HTTP_RATE_LIMIT_MAX, 120),
    httpRateLimitWindowMs: parsePositiveInt(process.env.HTTP_RATE_LIMIT_WINDOW_MS, 60_000),
    billboardsPath: resolve(__dirname, '../data/billboards.json'),
  };

  return {
    ...base,
    ...overrides,
  };
}

export const config = loadConfig();
