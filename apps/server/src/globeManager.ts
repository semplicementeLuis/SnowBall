import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  ALLOWED_REACTIONS,
  CHAT_MAX_LENGTH,
  GLOBE_RADIUS,
  SNOWBALL_COOLDOWN_MS,
  sanitizeNickname,
  sanitizeText,
  type PlayerProfile,
  type PlayerState,
  type ServerMessage,
  type Vec3,
} from '@snowglobe/shared';

interface GlobeRoom {
  id: string;
  players: Map<string, { ws: WebSocket; state: PlayerState }>;
  spectators: Set<WebSocket>;
}

interface RateBucket {
  windowStart: number;
  count: number;
}

interface ClientSession {
  playerId: string;
  globeId: string;
  spectator: boolean;
  joined: boolean;
  moveBucket: RateBucket;
  chatBucket: RateBucket;
  reactionBucket: RateBucket;
  lastSnowballAt: number;
  lastMoveAt: number;
}

export interface GlobeManagerOptions {
  maxUsersPerGlobe: number;
  maxGlobes: number;
  maxSpectators: number;
  maxBufferedBytes: number;
  hardKillBufferedBytes: number;
}

function allowRate(bucket: RateBucket, maxPerSec: number, now: number): boolean {
  if (now - bucket.windowStart >= 1000) {
    bucket.windowStart = now;
    bucket.count = 1;
    return true;
  }
  if (bucket.count >= maxPerSec) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export class GlobeManager {
  private readonly globes = new Map<string, GlobeRoom>();
  private readonly sessions = new Map<WebSocket, ClientSession>();
  private nextGlobeNum = 1;

  constructor(private readonly options: GlobeManagerOptions) {}

  isJoined(ws: WebSocket): boolean {
    return this.sessions.get(ws)?.joined ?? false;
  }

  private safeSendRaw(ws: WebSocket, payload: string, critical = false): void {
    if (ws.readyState !== ws.OPEN) {
      return;
    }
    if (ws.bufferedAmount > this.options.hardKillBufferedBytes) {
      ws.terminate();
      return;
    }
    if (!critical && ws.bufferedAmount > this.options.maxBufferedBytes) {
      return;
    }
    ws.send(payload);
  }

  private sendJson(ws: WebSocket, message: ServerMessage, critical = true): void {
    this.safeSendRaw(ws, JSON.stringify(message), critical);
  }

  private countSpectators(): number {
    let total = 0;
    for (const globe of this.globes.values()) {
      total += globe.spectators.size;
    }
    return total;
  }

  handleJoin(ws: WebSocket, rawProfile: PlayerProfile): void {
    // Reject duplicate joins on the same socket to prevent join/leave broadcast floods
    if (this.sessions.has(ws)) {
      this.sendJson(ws, {
        type: 'error',
        code: 'ALREADY_JOINED',
        message: 'Session already joined',
      });
      return;
    }

    const cleanNick = sanitizeNickname(rawProfile.nickname) || 'SnowElf';
    const profile: PlayerProfile = {
      nickname: cleanNick,
      color: rawProfile.color,
      hat: rawProfile.hat,
    };

    let targetGlobe: GlobeRoom | null = null;
    let isSpectator = false;

    for (const globe of this.globes.values()) {
      if (globe.players.size < this.options.maxUsersPerGlobe) {
        targetGlobe = globe;
        break;
      }
    }

    if (!targetGlobe && this.globes.size < this.options.maxGlobes) {
      const id = `globe-${this.nextGlobeNum++}`;
      targetGlobe = {
        id,
        players: new Map(),
        spectators: new Set(),
      };
      this.globes.set(id, targetGlobe);
    }

    if (!targetGlobe) {
      if (this.countSpectators() >= this.options.maxSpectators) {
        this.sendJson(ws, {
          type: 'error',
          code: 'SERVER_FULL',
          message: 'All snowglobes are currently full',
        });
        ws.close(1013, 'Server full');
        return;
      }

      const firstGlobe = this.globes.values().next().value;
      if (firstGlobe) {
        targetGlobe = firstGlobe;
      } else {
        targetGlobe = {
          id: 'globe-1',
          players: new Map(),
          spectators: new Set(),
        };
        this.globes.set('globe-1', targetGlobe);
      }
      isSpectator = true;
    }

    const playerId = randomUUID().slice(0, 12);
    const now = Date.now();

    const session: ClientSession = {
      playerId,
      globeId: targetGlobe.id,
      spectator: isSpectator,
      joined: true,
      moveBucket: { windowStart: now, count: 0 },
      chatBucket: { windowStart: now, count: 0 },
      reactionBucket: { windowStart: now, count: 0 },
      lastSnowballAt: 0,
      lastMoveAt: now,
    };
    this.sessions.set(ws, session);

    if (isSpectator) {
      targetGlobe.spectators.add(ws);
    } else {
      const spawnState: PlayerState = {
        id: playerId,
        profile,
        position: {
          x: Number(((Math.random() - 0.5) * 3.0).toFixed(3)),
          y: 0,
          z: Number((11.4 + Math.random() * 1.6).toFixed(3)),
        },
        rotationY: 0,
      };
      targetGlobe.players.set(playerId, { ws, state: spawnState });

      this.broadcastToGlobe(
        targetGlobe,
        { type: 'player:join', player: spawnState },
        ws,
        true,
      );
    }

    this.sendJson(ws, {
      type: 'welcome',
      playerId,
      globeId: targetGlobe.id,
      spectator: isSpectator,
      maxUsersPerGlobe: this.options.maxUsersPerGlobe,
    });

    const currentPlayers = Array.from(targetGlobe.players.values()).map((p) => p.state);
    this.sendJson(ws, {
      type: 'globe:state',
      globeId: targetGlobe.id,
      players: currentPlayers,
    });

    const stats = this.getGlobalStats();
    this.sendJson(ws, {
      type: 'global:stats',
      totalUsers: stats.totalUsers,
      activeGlobes: stats.activeGlobes,
    });
  }

  handleMove(ws: WebSocket, position: Vec3, rotationY: number): void {
    const session = this.sessions.get(ws);
    if (!session || session.spectator) return;

    const now = Date.now();
    if (!allowRate(session.moveBucket, 25, now)) return;

    if (
      Math.hypot(position.x, position.z) > GLOBE_RADIUS ||
      position.y < -0.5 ||
      position.y > 8
    ) {
      return;
    }

    const globe = this.globes.get(session.globeId);
    if (!globe) return;
    const entry = globe.players.get(session.playerId);
    if (!entry) return;

    // Anti-teleport speed sanity check (allows sprinting + jitter, blocks instant cross-map leaps)
    const dtSec = Math.max(0.016, Math.min(2.0, (now - session.lastMoveAt) / 1000));
    const horizDist = Math.hypot(
      position.x - entry.state.position.x,
      position.z - entry.state.position.z,
    );
    const maxAllowedJump = Math.max(4.5, 13 * dtSec + 3.5);
    if (horizDist > maxAllowedJump) {
      return;
    }

    session.lastMoveAt = now;
    entry.state.position = position;
    entry.state.rotationY = rotationY;

    this.broadcastToGlobe(
      globe,
      {
        type: 'player:move',
        playerId: session.playerId,
        position,
        rotationY,
      },
      ws,
      false,
    );
  }

  handleChat(ws: WebSocket, rawText: string, isInterim?: boolean): void {
    const session = this.sessions.get(ws);
    if (!session || session.spectator) return;

    const now = Date.now();
    if (!allowRate(session.chatBucket, 5, now)) return;

    const text = sanitizeText(rawText, CHAT_MAX_LENGTH);
    if (!text) return;

    const globe = this.globes.get(session.globeId);
    if (!globe) return;

    this.broadcastToGlobe(
      globe,
      {
        type: 'chat:msg',
        playerId: session.playerId,
        text,
        isInterim: isInterim ? true : undefined,
        ts: now,
      },
      ws,
      !isInterim,
    );
  }

  handleReaction(ws: WebSocket, rawEmoji: string): void {
    const session = this.sessions.get(ws);
    if (!session || session.spectator) return;

    if (!(ALLOWED_REACTIONS as readonly string[]).includes(rawEmoji)) {
      return;
    }

    const now = Date.now();
    if (!allowRate(session.reactionBucket, 3, now)) return;

    const globe = this.globes.get(session.globeId);
    if (!globe) return;

    this.broadcastToGlobe(
      globe,
      {
        type: 'reaction',
        playerId: session.playerId,
        emoji: rawEmoji,
      },
      ws,
      false,
    );
  }

  handleSnowballThrow(ws: WebSocket, origin: Vec3, direction: Vec3): void {
    const session = this.sessions.get(ws);
    if (!session || session.spectator) return;

    const now = Date.now();
    if (now - session.lastSnowballAt < SNOWBALL_COOLDOWN_MS - 50) {
      return;
    }

    const len = Math.hypot(direction.x, direction.y, direction.z);
    if (len < 1e-4) return;

    const globe = this.globes.get(session.globeId);
    if (!globe) return;
    const entry = globe.players.get(session.playerId);
    if (!entry) return;

    const pPos = entry.state.position;
    let ox = origin.x;
    let oz = origin.z;
    const dx = ox - pPos.x;
    const dz = oz - pPos.z;
    const dHoriz = Math.hypot(dx, dz);
    if (dHoriz > 3.5) {
      const s = 3.5 / dHoriz;
      ox = pPos.x + dx * s;
      oz = pPos.z + dz * s;
    }
    const oy = Math.max(0.2, Math.min(6, origin.y));

    const normDir: Vec3 = {
      x: direction.x / len,
      y: direction.y / len,
      z: direction.z / len,
    };

    session.lastSnowballAt = now;

    this.broadcastToGlobe(
      globe,
      {
        type: 'snowball:throw',
        playerId: session.playerId,
        origin: { x: ox, y: oy, z: oz },
        direction: normDir,
        ts: now,
      },
      ws,
      false,
    );
  }

  handleDisconnect(ws: WebSocket): void {
    const session = this.sessions.get(ws);
    if (!session) return;
    this.sessions.delete(ws);

    const globe = this.globes.get(session.globeId);
    if (!globe) return;

    if (session.spectator) {
      globe.spectators.delete(ws);
    } else {
      const removed = globe.players.delete(session.playerId);
      if (removed) {
        this.broadcastToGlobe(
          globe,
          {
            type: 'player:leave',
            playerId: session.playerId,
          },
          undefined,
          true,
        );
      }
    }

    if (globe.players.size === 0 && globe.spectators.size === 0) {
      this.globes.delete(globe.id);
    }
  }

  getGlobalStats(): {
    totalUsers: number;
    activeGlobes: number;
    maxUsersPerGlobe: number;
    maxGlobes: number;
  } {
    let totalUsers = 0;
    for (const globe of this.globes.values()) {
      totalUsers += globe.players.size;
    }
    return {
      totalUsers,
      activeGlobes: this.globes.size,
      maxUsersPerGlobe: this.options.maxUsersPerGlobe,
      maxGlobes: this.options.maxGlobes,
    };
  }

  getHealthMetrics() {
    const stats = this.getGlobalStats();
    return {
      ...stats,
      spectators: this.countSpectators(),
      maxSpectators: this.options.maxSpectators,
    };
  }

  broadcastGlobalStats(): void {
    if (this.sessions.size === 0) return;
    const stats = this.getGlobalStats();
    const payload = JSON.stringify({
      type: 'global:stats',
      totalUsers: stats.totalUsers,
      activeGlobes: stats.activeGlobes,
    } satisfies ServerMessage);

    for (const ws of this.sessions.keys()) {
      this.safeSendRaw(ws, payload, false);
    }
  }

  private broadcastToGlobe(
    globe: GlobeRoom,
    message: ServerMessage,
    excludeWs?: WebSocket,
    critical = false,
  ): void {
    const payload = JSON.stringify(message);
    for (const { ws } of globe.players.values()) {
      if (ws !== excludeWs) {
        this.safeSendRaw(ws, payload, critical);
      }
    }
    for (const specWs of globe.spectators) {
      if (specWs !== excludeWs) {
        this.safeSendRaw(specWs, payload, critical);
      }
    }
  }
}
