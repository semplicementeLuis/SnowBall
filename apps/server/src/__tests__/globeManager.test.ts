import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { BillboardCache } from '../billboardCache.js';
import { GlobeManager } from '../globeManager.js';

function createMockWs(): {
  ws: WebSocket;
  sent: Array<Record<string, unknown>>;
  closed: boolean;
} {
  const sent: Array<Record<string, unknown>> = [];
  const state = { closed: false };
  const ws = {
    readyState: 1,
    OPEN: 1,
    bufferedAmount: 0,
    send(payload: string) {
      sent.push(JSON.parse(payload) as Record<string, unknown>);
    },
    close() {
      state.closed = true;
      (ws as { readyState: number }).readyState = 3;
    },
    terminate() {
      state.closed = true;
      (ws as { readyState: number }).readyState = 3;
    },
  } as unknown as WebSocket;

  return {
    ws,
    sent,
    get closed() {
      return state.closed;
    },
  };
}

describe('GlobeManager & BillboardCache', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.useRealTimers();
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) await rm(dir, { recursive: true, force: true });
    }
  });

  it('blocks teleportation leaps, clamps snowball origins, and cleans up empty globes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));

    const manager = new GlobeManager({
      maxUsersPerGlobe: 2,
      maxGlobes: 2,
      maxSpectators: 5,
      maxBufferedBytes: 64 * 1024,
      hardKillBufferedBytes: 256 * 1024,
    });

    const p1 = createMockWs();
    const p2 = createMockWs();
    manager.handleJoin(p1.ws, { nickname: 'Elf1', color: '#E63946', hat: 'santa' });
    manager.handleJoin(p2.ws, { nickname: 'Elf2', color: '#2A9D8F', hat: 'elf' });

    const welcome1 = p1.sent.find((m) => m.type === 'welcome');
    expect(welcome1?.maxUsersPerGlobe).toBe(2);
    expect(manager.getGlobalStats().activeGlobes).toBe(1);

    // Get p1's spawn position from p2's globe:state
    const state2 = p2.sent.find((m) => m.type === 'globe:state') as {
      players: Array<{ id: string; position: { x: number; y: number; z: number } }>;
    };
    const p1Spawn = state2.players[0]!.position;

    // Teleport across the map -> ignored
    p2.sent.length = 0;
    manager.handleMove(p1.ws, { x: -17, y: 0, z: -17 }, 0);
    expect(p2.sent.some((m) => m.type === 'player:move')).toBe(false);

    // Normal small step -> broadcast
    manager.handleMove(p1.ws, { x: p1Spawn.x + 0.5, y: 0, z: p1Spawn.z - 0.5 }, 0.2);
    expect(p2.sent.some((m) => m.type === 'player:move')).toBe(true);

    // Snowball throw from far away origin -> clamped to 3.5m around player
    p2.sent.length = 0;
    manager.handleSnowballThrow(
      p1.ws,
      { x: 15, y: 10, z: 15 },
      { x: 0, y: 0, z: -3 },
    );
    const thrown = p2.sent.find((m) => m.type === 'snowball:throw') as {
      origin: { x: number; y: number; z: number };
      direction: { x: number; y: number; z: number };
    };
    expect(thrown).toBeDefined();
    expect(thrown.origin.y).toBe(6);
    expect(thrown.direction.z).toBeCloseTo(-1, 5);

    // Immediate second throw within cooldown -> ignored
    p2.sent.length = 0;
    manager.handleSnowballThrow(p1.ws, { x: p1Spawn.x, y: 1.2, z: p1Spawn.z }, { x: 0, y: 0, z: -1 });
    expect(p2.sent.length).toBe(0);

    // Disconnect both -> globe cleaned up
    manager.handleDisconnect(p1.ws);
    manager.handleDisconnect(p2.ws);
    expect(manager.getGlobalStats().activeGlobes).toBe(0);
    expect(manager.getGlobalStats().totalUsers).toBe(0);
  });

  it('normalizes expired billboard slots back to empty', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'snowglobe-bb-'));
    tempDirs.push(dir);
    const file = join(dir, 'billboards.json');

    await writeFile(
      file,
      JSON.stringify([
        {
          slotId: 1,
          status: 'active',
          title: 'Expired Sponsor',
          expiresAt: '2020-01-01T00:00:00.000Z',
        },
        {
          slotId: 2,
          status: 'active',
          title: 'Active Sponsor',
          tagline: 'To the moon!',
          expiresAt: '2099-01-01T00:00:00.000Z',
        },
        { slotId: 3, status: 'empty' },
        { slotId: 4, status: 'empty' },
        { slotId: 5, status: 'empty' },
        { slotId: 6, status: 'empty' },
      ]),
      'utf8',
    );

    const cache = new BillboardCache(file, 15_000);
    const slots = await cache.getSlots();
    expect(slots[0]).toEqual({ slotId: 1, status: 'empty' });
    expect(slots[1]?.status).toBe('active');
    expect(slots[1]?.title).toBe('Active Sponsor');
  });
});
