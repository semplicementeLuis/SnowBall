import {
  ALLOWED_REACTIONS,
  CHAT_MAX_LENGTH,
  DEFAULT_MAX_USERS_PER_GLOBE,
  ServerMessageSchema,
  sanitizeText,
  type AllowedReaction,
  type BillboardSlot,
  type ClientMessage,
  type PlayerProfile,
  type PlayerState,
  type Vec3,
} from '@snowglobe/shared';
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { playReactionPop } from '../scene/footsteps';

export interface RemotePlayerData {
  id: string;
  profile: PlayerProfile;
  targetPos: Vec3;
  targetRotY: number;
  currentPos: Vec3;
  currentRotY: number;
  lastMoveMs: number;
  hitUntilMs: number;
  chat: { text: string; isInterim: boolean; expiresAt: number } | null;
  reaction: { emoji: string; expiresAt: number } | null;
}

export interface ChatFeedEntry {
  id: string;
  playerId: string;
  nickname: string;
  text: string;
  ts: number;
  isSelf: boolean;
}

export interface IncomingSnowball {
  playerId: string;
  origin: Vec3;
  direction: Vec3;
  ts: number;
}

export interface GlobalStats {
  totalUsers: number;
  activeGlobes: number;
}

export function useMultiplayer(profile: PlayerProfile | null) {
  const wsRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const spectatorRef = useRef(false);
  const lastMoveSentRef = useRef<{
    ts: number;
    x: number;
    y: number;
    z: number;
    rotY: number;
  }>({ ts: 0, x: 0, y: 0, z: 0, rotY: 0 });

  const remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>> =
    useRef(new Map());
  const incomingSnowballsRef: MutableRefObject<IncomingSnowball[]> = useRef([]);

  const [connected, setConnected] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [globeId, setGlobeId] = useState<string | null>(null);
  const [spectator, setSpectator] = useState(false);
  const [maxUsersPerGlobe, setMaxUsersPerGlobe] = useState(DEFAULT_MAX_USERS_PER_GLOBE);
  const [liveBillboards, setLiveBillboards] = useState<BillboardSlot[] | null>(null);
  const [roster, setRoster] = useState<Array<{ id: string; profile: PlayerProfile }>>(
    [],
  );
  const [chatLog, setChatLog] = useState<ChatFeedEntry[]>([]);
  const [globalStats, setGlobalStats] = useState<GlobalStats>({
    totalUsers: 1,
    activeGlobes: 1,
  });
  const [mutedIds, setMutedIds] = useState<Set<string>>(() => new Set());
  const mutedIdsRef = useRef(mutedIds);
  mutedIdsRef.current = mutedIds;

  const syncRoster = useCallback(() => {
    const list: Array<{ id: string; profile: PlayerProfile }> = [];
    for (const p of remotePlayersRef.current.values()) {
      list.push({ id: p.id, profile: p.profile });
    }
    setRoster(list);
  }, []);

  const sendPacket = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const toggleMute = useCallback((id: string) => {
    setMutedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const sendMove = useCallback(
    (x: number, y: number, z: number, rotY: number) => {
      if (spectatorRef.current) return;
      const now = performance.now();
      const prev = lastMoveSentRef.current;
      if (now - prev.ts < 55) return;

      const delta =
        Math.abs(x - prev.x) +
        Math.abs(y - prev.y) +
        Math.abs(z - prev.z) +
        Math.abs(rotY - prev.rotY);
      if (delta < 0.01) return;

      lastMoveSentRef.current = { ts: now, x, y, z, rotY };
      sendPacket({
        type: 'move',
        position: { x, y, z },
        rotationY: rotY,
      });
    },
    [sendPacket],
  );

  const sendChat = useCallback(
    (rawText: string, isInterim?: boolean) => {
      if (spectatorRef.current) return;
      const clean = sanitizeText(rawText, CHAT_MAX_LENGTH);
      if (!clean) return;

      sendPacket({
        type: 'chat',
        text: clean,
        isInterim: isInterim ? true : undefined,
      });

      if (!isInterim && profile) {
        const now = Date.now();
        setChatLog((prev) =>
          [
            ...prev,
            {
              id: `self-${now}-${Math.random().toString(36).slice(2, 6)}`,
              playerId: selfIdRef.current ?? 'self',
              nickname: profile.nickname,
              text: clean,
              ts: now,
              isSelf: true,
            },
          ].slice(-18),
        );
      }
    },
    [profile, sendPacket],
  );

  const sendReaction = useCallback(
    (rawEmoji: string) => {
      if (spectatorRef.current) return;
      const emoji = sanitizeText(rawEmoji, 16);
      if (!(ALLOWED_REACTIONS as readonly string[]).includes(emoji)) return;

      sendPacket({ type: 'reaction', emoji: emoji as AllowedReaction });
      playReactionPop();

      if (profile) {
        const now = Date.now();
        setChatLog((prev) =>
          [
            ...prev,
            {
              id: `react-${now}-${Math.random().toString(36).slice(2, 6)}`,
              playerId: selfIdRef.current ?? 'self',
              nickname: profile.nickname,
              text: emoji,
              ts: now,
              isSelf: true,
            },
          ].slice(-18),
        );
      }
    },
    [profile, sendPacket],
  );

  const sendSnowballThrow = useCallback(
    (origin: Vec3, direction: Vec3) => {
      if (spectatorRef.current) return;
      sendPacket({
        type: 'snowball:throw',
        origin,
        direction,
      });
    },
    [sendPacket],
  );

  useEffect(() => {
    if (!profile) {
      remotePlayersRef.current.clear();
      setRoster([]);
      setConnected(false);
      setPlayerId(null);
      setGlobeId(null);
      setSpectator(false);
      spectatorRef.current = false;
      return;
    }

    let disposed = false;
    let reconnectTimer: number | null = null;
    let backoffMs = 1000;

    const toRemoteEntry = (p: PlayerState): RemotePlayerData => ({
      id: p.id,
      profile: p.profile,
      targetPos: { ...p.position },
      targetRotY: p.rotationY,
      currentPos: { ...p.position },
      currentRotY: p.rotationY,
      lastMoveMs: 0,
      hitUntilMs: 0,
      chat: null,
      reaction: null,
    });

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        backoffMs = 1000;
        setConnected(true);
        ws.send(JSON.stringify({ type: 'join', profile } satisfies ClientMessage));
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(String(event.data));
        } catch {
          return;
        }

        const parsed = ServerMessageSchema.safeParse(parsedJson);
        if (!parsed.success) return;
        const msg = parsed.data;

        switch (msg.type) {
          case 'welcome':
            selfIdRef.current = msg.playerId;
            spectatorRef.current = msg.spectator;
            setPlayerId(msg.playerId);
            setGlobeId(msg.globeId);
            setSpectator(msg.spectator);
            if (msg.maxUsersPerGlobe) {
              setMaxUsersPerGlobe(msg.maxUsersPerGlobe);
            }
            break;

          case 'globe:state': {
            const map = remotePlayersRef.current;
            map.clear();
            for (const p of msg.players) {
              if (p.id !== selfIdRef.current) {
                map.set(p.id, toRemoteEntry(p));
              }
            }
            syncRoster();
            break;
          }

          case 'player:join':
            if (msg.player.id !== selfIdRef.current) {
              remotePlayersRef.current.set(msg.player.id, toRemoteEntry(msg.player));
              syncRoster();
            }
            break;

          case 'player:leave':
            if (remotePlayersRef.current.delete(msg.playerId)) {
              syncRoster();
            }
            break;

          case 'player:move': {
            const peer = remotePlayersRef.current.get(msg.playerId);
            if (peer) {
              peer.targetPos = msg.position;
              peer.targetRotY = msg.rotationY;
              peer.lastMoveMs = Date.now();
            }
            break;
          }

          case 'chat:msg': {
            const peer = remotePlayersRef.current.get(msg.playerId);
            const now = Date.now();
            if (peer) {
              peer.chat = {
                text: msg.text,
                isInterim: Boolean(msg.isInterim),
                expiresAt: now + 5000,
              };
            }
            if (!msg.isInterim && !mutedIdsRef.current.has(msg.playerId)) {
              setChatLog((prev) =>
                [
                  ...prev,
                  {
                    id: `${msg.playerId}-${msg.ts}-${Math.random().toString(36).slice(2, 6)}`,
                    playerId: msg.playerId,
                    nickname: peer?.profile.nickname ?? 'Visitor',
                    text: msg.text,
                    ts: now,
                    isSelf: false,
                  },
                ].slice(-18),
              );
            }
            break;
          }

          case 'reaction': {
            const peer = remotePlayersRef.current.get(msg.playerId);
            const now = Date.now();
            if (peer) {
              peer.reaction = {
                emoji: msg.emoji,
                expiresAt: now + 3500,
              };
            }
            if (!mutedIdsRef.current.has(msg.playerId)) {
              playReactionPop();
            }
            break;
          }

          case 'snowball:throw':
            if (msg.playerId !== selfIdRef.current) {
              incomingSnowballsRef.current.push({
                playerId: msg.playerId,
                origin: msg.origin,
                direction: msg.direction,
                ts: msg.ts,
              });
            }
            break;

          case 'global:stats':
            setGlobalStats({
              totalUsers: msg.totalUsers,
              activeGlobes: msg.activeGlobes,
            });
            break;

          case 'billboards:update':
            setLiveBillboards(msg.slots);
            break;
        }
      };

      ws.onerror = () => {
        // Handled in onclose
      };

      ws.onclose = (event) => {
        setConnected(false);
        if (disposed) return;
        let baseWait = backoffMs;
        if (event.code === 1008) {
          baseWait = Math.max(baseWait, 12_000);
        } else if (event.code === 1013) {
          baseWait = Math.max(baseWait, 10_000);
        }
        const jitterFactor = 0.75 + Math.random() * 0.5;
        const wait = Math.round(baseWait * jitterFactor);
        backoffMs = Math.min(15_000, backoffMs * 2);
        reconnectTimer = window.setTimeout(connect, wait);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      remotePlayersRef.current.clear();
    };
  }, [profile, syncRoster]);

  return {
    connected,
    playerId,
    globeId,
    spectator,
    maxUsersPerGlobe,
    liveBillboards,
    roster,
    chatLog,
    globalStats,
    mutedIds,
    remotePlayersRef,
    incomingSnowballsRef,
    toggleMute,
    sendMove,
    sendChat,
    sendReaction,
    sendSnowballThrow,
  };
}
