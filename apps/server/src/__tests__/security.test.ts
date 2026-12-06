import http from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { AVATAR_COLORS, type ServerMessage } from '@snowglobe/shared';
import { buildServer, type BuiltServer } from '../server.js';

function getPort(srv: BuiltServer): number {
  const addr = srv.app.server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Server has no numeric port');
  }
  return addr.port;
}

async function connectWs(
  url: string,
  options?: WebSocket.ClientOptions,
): Promise<WebSocket> {
  return await new Promise((resolve, reject) => {
    const ws = new WebSocket(url, options);
    ws.once('open', () => resolve(ws));
    ws.once('error', (err) => reject(err));
  });
}

function createMessageQueue(ws: WebSocket) {
  const queue: ServerMessage[] = [];
  const waiters: Array<(msg: ServerMessage) => void> = [];

  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString('utf8')) as ServerMessage;
    const waiter = waiters.shift();
    if (waiter) {
      waiter(msg);
    } else {
      queue.push(msg);
    }
  });

  return {
    next(timeoutMs = 3000): Promise<ServerMessage> {
      const queued = queue.shift();
      if (queued) {
        return Promise.resolve(queued);
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          const idx = waiters.indexOf(onMsg);
          if (idx >= 0) waiters.splice(idx, 1);
          reject(new Error('Timed out waiting for WS message'));
        }, timeoutMs);
        const onMsg = (msg: ServerMessage) => {
          clearTimeout(timer);
          resolve(msg);
        };
        waiters.push(onMsg);
      });
    },
  };
}

function waitForClose(ws: WebSocket, timeoutMs = 3000): Promise<{ code: number; reason: string }> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === ws.CLOSED) {
      resolve({ code: 1005, reason: '' });
      return;
    }
    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for WS close'));
    }, timeoutMs);
    ws.once('close', (code, reason) => {
      clearTimeout(timer);
      resolve({ code, reason: reason.toString('utf8') });
    });
  });
}

function rawUpgradeAttempt(
  port: number,
  opts: { hostHeader?: string; originHeader?: string; path?: string },
): Promise<{ statusCode: number; statusLine: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: opts.path ?? '/ws',
      method: 'GET',
      headers: {
        ...(opts.hostHeader ? { Host: opts.hostHeader } : {}),
        ...(opts.originHeader ? { Origin: opts.originHeader } : {}),
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
        'Sec-WebSocket-Version': '13',
      },
    });

    req.on('response', (res) => {
      res.resume();
      resolve({ statusCode: res.statusCode ?? 0, statusLine: res.statusMessage ?? '' });
    });
    req.on('upgrade', (_res, socket) => {
      socket.destroy();
      resolve({ statusCode: 101, statusLine: 'Switching Protocols' });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('Server security, rate limits, sharding, and anti-abuse controls', () => {
  const servers: BuiltServer[] = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (servers.length > 0) {
      const srv = servers.pop();
      if (srv) {
        await srv.close();
      }
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });

  it('serves strict security headers, cached billboards, and enforces HTTP rate limiting', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'snowglobe-test-'));
    tempDirs.push(dir);
    const billboardsFile = join(dir, 'billboards.json');
    await writeFile(
      billboardsFile,
      JSON.stringify([
        { slotId: 1, status: 'empty' },
        { slotId: 2, status: 'empty' },
        { slotId: 3, status: 'empty' },
        { slotId: 4, status: 'empty' },
        { slotId: 5, status: 'empty' },
        { slotId: 6, status: 'empty' },
      ]),
      'utf8',
    );

    const srv = await buildServer({
      nodeEnv: 'test',
      port: 0,
      billboardsPath: billboardsFile,
      httpRateLimitMax: 5,
      httpRateLimitWindowMs: 10_000,
    });
    servers.push(srv);
    await srv.app.listen({ port: 0, host: '127.0.0.1' });
    const port = getPort(srv);

    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('DENY');
    expect(healthRes.headers.get('referrer-policy')).toBe('no-referrer');
    expect(healthRes.headers.get('content-security-policy')).toContain("default-src 'none'");
    const healthBody = (await healthRes.json()) as { status: string; spectators: number };
    expect(healthBody.status).toBe('ok');
    expect(healthBody.spectators).toBe(0);

    // Trigger HTTP rate limit on /api/billboards
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await fetch(`http://127.0.0.1:${port}/api/billboards`);
      statuses.push(res.status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('survives malformed Host header, rejects bad Origin (403), and enforces per-IP WS cap (429)', async () => {
    const srv = await buildServer({
      nodeEnv: 'test',
      port: 0,
      allowedOrigins: ['http://localhost:5173'],
      requireOrigin: true,
      maxConnectionsPerIp: 2,
    });
    servers.push(srv);
    await srv.app.listen({ port: 0, host: '127.0.0.1' });
    const port = getPort(srv);

    // Malformed Host header should not crash the server or throw unhandled URL errors
    const malformedHost = await rawUpgradeAttempt(port, {
      hostHeader: 'bad host header:::[',
      originHeader: 'http://localhost:5173',
    });
    expect(malformedHost.statusCode).toBe(101);

    // Missing or disallowed Origin -> 403
    const missingOrigin = await rawUpgradeAttempt(port, {});
    expect(missingOrigin.statusCode).toBe(403);

    const evilOrigin = await rawUpgradeAttempt(port, {
      originHeader: 'https://evil-attacker.example',
    });
    expect(evilOrigin.statusCode).toBe(403);

    // Per-IP cap (2 concurrent connections allowed, 3rd rejected with 429)
    const ws1 = await connectWs(`ws://127.0.0.1:${port}/ws`, {
      origin: 'http://localhost:5173',
    });
    const ws2 = await connectWs(`ws://127.0.0.1:${port}/ws`, {
      origin: 'http://localhost:5173',
    });

    const thirdAttempt = await rawUpgradeAttempt(port, {
      originHeader: 'http://localhost:5173',
    });
    expect(thirdAttempt.statusCode).toBe(429);

    // Releasing one slot allows a new connection
    const closePromise = waitForClose(ws1);
    ws1.close();
    await closePromise;

    const ws3 = await connectWs(`ws://127.0.0.1:${port}/ws`, {
      origin: 'http://localhost:5173',
    });
    expect(ws3.readyState).toBe(ws3.OPEN);

    ws2.close();
    ws3.close();
  });

  it('closes unjoined idle sockets on join timeout and enforces spectator cap (1013)', async () => {
    const srv = await buildServer({
      nodeEnv: 'test',
      port: 0,
      allowedOrigins: ['http://localhost:5173'],
      requireOrigin: false,
      wsJoinTimeoutMs: 120,
      maxUsersPerGlobe: 1,
      maxGlobes: 1,
      maxSpectators: 1,
      maxConnectionsPerIp: 10,
    });
    servers.push(srv);
    await srv.app.listen({ port: 0, host: '127.0.0.1' });
    const port = getPort(srv);

    // 1. Idle unjoined socket gets kicked with JOIN_TIMEOUT + 1008
    const idleWs = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const idleQ = createMessageQueue(idleWs);
    const closedPromise = waitForClose(idleWs);
    const errMsg = await idleQ.next();
    expect(errMsg).toEqual({
      type: 'error',
      code: 'JOIN_TIMEOUT',
      message: 'Join handshake timed out',
    });
    const closed = await closedPromise;
    expect(closed.code).toBe(1008);

    // 2. Fill globe (1 user) + fill spectator cap (1 spectator) -> 3rd gets SERVER_FULL (1013)
    const playerWs = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const q1 = createMessageQueue(playerWs);
    playerWs.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: 'Alice', color: AVATAR_COLORS[0], hat: 'santa' },
      }),
    );
    const w1 = await q1.next();
    expect(w1.type === 'welcome' && w1.spectator).toBe(false);

    const specWs = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const q2 = createMessageQueue(specWs);
    specWs.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: 'Bob', color: AVATAR_COLORS[1], hat: 'elf' },
      }),
    );
    const w2 = await q2.next();
    expect(w2.type === 'welcome' && w2.spectator).toBe(true);

    const overflowWs = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const qOverflow = createMessageQueue(overflowWs);
    const overflowClose = waitForClose(overflowWs);
    overflowWs.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: 'Charlie', color: AVATAR_COLORS[2], hat: 'beanie' },
      }),
    );
    expect(await qOverflow.next()).toEqual({
      type: 'error',
      code: 'SERVER_FULL',
      message: 'All snowglobes are currently full',
    });
    expect((await overflowClose).code).toBe(1013);

    playerWs.close();
    specWs.close();
  });

  it('blocks duplicate joins, strips XSS, blocks disallowed reactions, and kicks on malformed strike threshold', async () => {
    const srv = await buildServer({
      nodeEnv: 'test',
      port: 0,
      requireOrigin: false,
      maxUsersPerGlobe: 4,
      maxGlobes: 2,
      maxConnectionsPerIp: 10,
    });
    servers.push(srv);
    await srv.app.listen({ port: 0, host: '127.0.0.1' });
    const port = getPort(srv);

    const ws1 = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const ws2 = await connectWs(`ws://127.0.0.1:${port}/ws`);
    const q1 = createMessageQueue(ws1);

    const messagesWs2: ServerMessage[] = [];
    ws2.on('message', (d) => {
      messagesWs2.push(JSON.parse(d.toString('utf8')) as ServerMessage);
    });

    ws1.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: '<script>Elf', color: AVATAR_COLORS[0], hat: 'santa' },
      }),
    );
    expect((await q1.next()).type).toBe('welcome');
    expect((await q1.next()).type).toBe('globe:state');
    expect((await q1.next()).type).toBe('global:stats');

    // Duplicate join attempt must return ALREADY_JOINED without dropping/rejoining
    ws1.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: 'Attacker', color: AVATAR_COLORS[0], hat: 'santa' },
      }),
    );
    expect(await q1.next()).toEqual({
      type: 'error',
      code: 'ALREADY_JOINED',
      message: 'Session already joined',
    });

    ws2.send(
      JSON.stringify({
        type: 'join',
        profile: { nickname: 'Receiver', color: AVATAR_COLORS[1], hat: 'elf' },
      }),
    );
    expect((await q1.next()).type).toBe('player:join');

    // XSS in chat stripped & disallowed reaction rejected
    ws1.send(JSON.stringify({ type: 'chat', text: '<b>Merry</b> Xmas!' }));
    ws1.send(JSON.stringify({ type: 'reaction', emoji: '😈' }));
    expect((await q1.next()).type).toBe('error');

    await new Promise((r) => setTimeout(r, 40));
    const chatFromWs1 = messagesWs2.find((m) => m.type === 'chat:msg');
    expect(chatFromWs1?.type === 'chat:msg' && chatFromWs1.text).toBe('bMerry/b Xmas!');

    // 8 malformed payloads trigger 1008 disconnect
    const strikeClose = waitForClose(ws1);
    for (let i = 0; i < 8; i++) {
      ws1.send('{not valid json');
    }
    expect((await strikeClose).code).toBe(1008);

    ws2.close();
  });
});
