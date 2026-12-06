import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  ClientMessageSchema,
  type ServerMessage,
} from '@snowglobe/shared';
import { BillboardCache } from './billboardCache.js';
import { loadConfig, type ServerConfig } from './config.js';
import { GlobeManager } from './globeManager.js';

interface SocketRuntimeState {
  isAlive: boolean;
  invalidStrikes: number;
  msgWindowStart: number;
  msgCount: number;
  pingWindowStart: number;
  pingCount: number;
  joinTimer: NodeJS.Timeout;
  released: boolean;
}

export interface BuiltServer {
  app: FastifyInstance;
  wss: WebSocketServer;
  globeManager: GlobeManager;
  config: ServerConfig;
  close: () => Promise<void>;
}

function sendWs(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

function rejectUpgrade(socket: Duplex, statusLine: string, body: string): void {
  try {
    socket.write(
      `HTTP/1.1 ${statusLine}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
    );
  } catch {
    // ignore broken pipe on rejected socket
  } finally {
    socket.destroy();
  }
}

function resolveClientIp(request: IncomingMessage, trustProxy: boolean | number): string {
  if (trustProxy) {
    const xff = request.headers['x-forwarded-for'];
    const rawList = Array.isArray(xff) ? xff.join(',') : xff;
    if (rawList) {
      const parts = rawList
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        const hops = typeof trustProxy === 'number' ? trustProxy : 1;
        const idx = Math.max(0, parts.length - hops);
        return parts[idx]!;
      }
    }
    const realIp = request.headers['x-real-ip'];
    const rawReal = Array.isArray(realIp) ? realIp[0] : realIp;
    if (rawReal?.trim()) {
      return rawReal.trim();
    }
  }
  return request.socket.remoteAddress ?? 'unknown';
}

function isOriginAllowed(
  originHeader: string | string[] | undefined,
  allowedOrigins: Set<string>,
  requireOrigin: boolean,
): boolean {
  const raw = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!raw) {
    return !requireOrigin;
  }
  try {
    const normalized = new URL(raw).origin;
    return allowedOrigins.has(normalized);
  } catch {
    return false;
  }
}

export async function buildServer(
  overrides: Partial<ServerConfig> = {},
): Promise<BuiltServer> {
  const cfg = loadConfig(overrides);
  const allowedOriginSet = new Set(cfg.allowedOrigins);
  const startedAtMs = Date.now();

  const trustProxyOption: boolean | ((address: string, hop: number) => boolean) =
    typeof cfg.trustProxy === 'number'
      ? (_address, hop) => hop <= (cfg.trustProxy as number)
      : cfg.trustProxy;

  const app = Fastify({
    logger: cfg.nodeEnv !== 'test',
    trustProxy: trustProxyOption,
    bodyLimit: 16 * 1024,
    requestTimeout: 10_000,
    connectionTimeout: 10_000,
    keepAliveTimeout: 5_000,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: cfg.nodeEnv === 'production',
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOriginSet.has(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    methods: ['GET', 'HEAD', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    max: cfg.httpRateLimitMax,
    timeWindow: cfg.httpRateLimitWindowMs,
    errorResponseBuilder: (_req, context) => ({
      error: 'Too Many Requests',
      statusCode: 429,
      retryAfter: context.after,
    }),
  });

  app.setErrorHandler((err, request, reply) => {
    request.log.error({ err }, 'Unhandled HTTP error');
    const fastifyErr = err as { statusCode?: unknown; message?: unknown };
    const statusCode =
      typeof fastifyErr.statusCode === 'number' ? fastifyErr.statusCode : 500;
    if (statusCode < 500) {
      const msg = typeof fastifyErr.message === 'string' && fastifyErr.message ? fastifyErr.message : 'Bad Request';
      void reply.status(statusCode).send({ error: msg });
      return;
    }
    void reply.status(500).send({ error: 'Internal Server Error' });
  });

  const globeManager = new GlobeManager({
    maxUsersPerGlobe: cfg.maxUsersPerGlobe,
    maxGlobes: cfg.maxGlobes,
    maxSpectators: cfg.maxSpectators,
    maxBufferedBytes: cfg.wsMaxBufferedBytes,
    hardKillBufferedBytes: cfg.wsHardKillBufferedBytes,
  });

  const billboardCache = new BillboardCache(cfg.billboardsPath, 15_000);

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8 * 1024,
  });

  const ipCounts = new Map<string, number>();

  app.get(
    '/api/health',
    {
      config: {
        rateLimit: {
          max: cfg.httpRateLimitMax * 2,
          timeWindow: cfg.httpRateLimitWindowMs,
        },
      },
    },
    async () => {
      const mem = process.memoryUsage();
      return {
        status: 'ok',
        service: 'btc-snowglobe-server',
        uptimeSec: Math.round((Date.now() - startedAtMs) / 1000),
        memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
        connections: wss.clients.size,
        ...globeManager.getHealthMetrics(),
      };
    },
  );

  app.get('/api/stats', async () => {
    return globeManager.getGlobalStats();
  });

  app.get('/api/billboards', async (request, reply) => {
    try {
      const slots = await billboardCache.getSlots();
      return { slots };
    } catch (err) {
      request.log.error({ err }, 'Failed to load billboards');
      return reply.status(500).send({ error: 'Failed to load billboards' });
    }
  });

  const socketStates = new Map<WebSocket, SocketRuntimeState>();

  wss.on('connection', (ws, request) => {
    const clientIp =
      (request as IncomingMessage & { _resolvedIp?: string })._resolvedIp ??
      resolveClientIp(request, cfg.trustProxy);

    const state: SocketRuntimeState = {
      isAlive: true,
      invalidStrikes: 0,
      msgWindowStart: Date.now(),
      msgCount: 0,
      pingWindowStart: Date.now(),
      pingCount: 0,
      released: false,
      joinTimer: setTimeout(() => {
        if (!globeManager.isJoined(ws)) {
          sendWs(ws, {
            type: 'error',
            code: 'JOIN_TIMEOUT',
            message: 'Join handshake timed out',
          });
          ws.close(1008, 'Join timeout');
        }
      }, cfg.wsJoinTimeoutMs),
    };
    socketStates.set(ws, state);

    const releaseConnection = () => {
      if (state.released) return;
      state.released = true;
      clearTimeout(state.joinTimer);
      socketStates.delete(ws);
      globeManager.handleDisconnect(ws);

      const prev = ipCounts.get(clientIp) ?? 0;
      if (prev <= 1) {
        ipCounts.delete(clientIp);
      } else {
        ipCounts.set(clientIp, prev - 1);
      }
    };

    ws.on('pong', () => {
      state.isAlive = true;
    });

    ws.on('message', (data) => {
      const now = Date.now();
      if (now - state.msgWindowStart >= 1000) {
        state.msgWindowStart = now;
        state.msgCount = 1;
      } else {
        state.msgCount += 1;
        if (state.msgCount > 45) {
          sendWs(ws, {
            type: 'error',
            code: 'RATE_LIMITED',
            message: 'Too many messages',
          });
          ws.close(1008, 'Rate limit exceeded');
          return;
        }
      }

      let json: unknown;
      try {
        json = JSON.parse(data.toString('utf8'));
      } catch {
        state.invalidStrikes += 1;
        sendWs(ws, {
          type: 'error',
          code: 'INVALID_PAYLOAD',
          message: 'Invalid message format',
        });
        if (state.invalidStrikes >= 8) {
          ws.close(1008, 'Too many invalid messages');
        }
        return;
      }

      const result = ClientMessageSchema.safeParse(json);
      if (!result.success) {
        state.invalidStrikes += 1;
        sendWs(ws, {
          type: 'error',
          code: 'INVALID_PAYLOAD',
          message: 'Invalid message format',
        });
        if (state.invalidStrikes >= 8) {
          ws.close(1008, 'Too many invalid messages');
        }
        return;
      }

      const msg = result.data;
      switch (msg.type) {
        case 'join':
          clearTimeout(state.joinTimer);
          globeManager.handleJoin(ws, msg.profile);
          break;
        case 'move':
          globeManager.handleMove(ws, msg.position, msg.rotationY);
          break;
        case 'chat':
          globeManager.handleChat(ws, msg.text, msg.isInterim);
          break;
        case 'reaction':
          globeManager.handleReaction(ws, msg.emoji);
          break;
        case 'snowball:throw':
          globeManager.handleSnowballThrow(ws, msg.origin, msg.direction);
          break;
        case 'ping': {
          if (now - state.pingWindowStart >= 1000) {
            state.pingWindowStart = now;
            state.pingCount = 1;
          } else {
            state.pingCount += 1;
            if (state.pingCount > 4) {
              return;
            }
          }
          sendWs(ws, {
            type: 'pong',
            ts: now,
          });
          break;
        }
      }
    });

    ws.on('close', releaseConnection);
    ws.on('error', releaseConnection);
  });

  const statsInterval = setInterval(() => {
    globeManager.broadcastGlobalStats();
  }, 10_000);

  const heartbeatInterval = setInterval(() => {
    for (const [ws, state] of socketStates.entries()) {
      if (!state.isAlive) {
        ws.terminate();
        continue;
      }
      state.isAlive = false;
      if (ws.readyState === ws.OPEN) {
        ws.ping();
      }
    }
  }, cfg.wsHeartbeatIntervalMs);

  app.server.on('upgrade', (request, socket, head) => {
    let pathname = '/';
    try {
      // Always parse against a fixed base so malformed Host headers never crash Node
      const parsed = new URL(request.url ?? '/', 'http://localhost');
      pathname = parsed.pathname;
    } catch {
      rejectUpgrade(socket, '400 Bad Request', 'Invalid request URL');
      return;
    }

    if (pathname !== '/ws') {
      rejectUpgrade(socket, '404 Not Found', 'Not found');
      return;
    }

    if (!isOriginAllowed(request.headers.origin, allowedOriginSet, cfg.requireOrigin)) {
      rejectUpgrade(socket, '403 Forbidden', 'Origin not allowed');
      return;
    }

    if (wss.clients.size >= cfg.maxTotalConnections) {
      rejectUpgrade(socket, '503 Service Unavailable', 'Server capacity reached');
      return;
    }

    const clientIp = resolveClientIp(request, cfg.trustProxy);
    const activeForIp = ipCounts.get(clientIp) ?? 0;
    if (activeForIp >= cfg.maxConnectionsPerIp) {
      rejectUpgrade(socket, '429 Too Many Requests', 'Too many connections from IP');
      return;
    }

    ipCounts.set(clientIp, activeForIp + 1);
    (request as IncomingMessage & { _resolvedIp?: string })._resolvedIp = clientIp;

    let upgraded = false;
    socket.once('close', () => {
      if (!upgraded) {
        const cur = ipCounts.get(clientIp) ?? 0;
        if (cur <= 1) {
          ipCounts.delete(clientIp);
        } else {
          ipCounts.set(clientIp, cur - 1);
        }
      }
    });

    wss.handleUpgrade(request, socket, head, (ws) => {
      upgraded = true;
      wss.emit('connection', ws, request);
    });
  });

  const close = async (): Promise<void> => {
    clearInterval(statsInterval);
    clearInterval(heartbeatInterval);
    for (const [ws, state] of socketStates.entries()) {
      clearTimeout(state.joinTimer);
      ws.terminate();
    }
    socketStates.clear();
    await new Promise<void>((resolveWss) => {
      wss.close(() => resolveWss());
    });
    await app.close();
  };

  return { app, wss, globeManager, config: cfg, close };
}
