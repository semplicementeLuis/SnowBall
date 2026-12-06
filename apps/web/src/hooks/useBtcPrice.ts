import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { playPumpDumpChime } from '../scene/footsteps';

export interface Candle {
  time: number; // epoch seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type BtcFeedSource = 'connecting' | 'binance' | 'coinbase' | 'rest';

export interface BtcPulseEvent {
  direction: 'pump' | 'dump';
  changePct: number;
  ts: number;
}

export interface BtcMarketSnapshot {
  price: number | null;
  prevPrice: number | null;
  change24hPct: number | null;
  high24h: number | null;
  low24h: number | null;
  candles: Candle[];
  source: BtcFeedSource;
  lastUpdateMs: number;
  pulse: BtcPulseEvent | null;
}

export interface BtcHudState {
  price: number | null;
  change24hPct: number | null;
  source: BtcFeedSource;
  direction: 'up' | 'down' | 'flat';
}

const MAX_CANDLES = 36;
const PULSE_WINDOW_MS = 10_000;
const PULSE_THRESHOLD = 0.0015; // ±0.15% in 10s
const PULSE_COOLDOWN_MS = 8_000;

async function fetchBinanceCandles(signal: AbortSignal): Promise<Candle[]> {
  const res = await fetch(
    `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=${MAX_CANDLES}`,
    { signal },
  );
  if (!res.ok) throw new Error(`Binance klines HTTP ${res.status}`);
  const rows = (await res.json()) as Array<
    [number, string, string, string, string, string]
  >;
  return rows
    .map((r) => ({
      time: Math.floor(r[0] / 1000),
      open: Number.parseFloat(r[1]),
      high: Number.parseFloat(r[2]),
      low: Number.parseFloat(r[3]),
      close: Number.parseFloat(r[4]),
      volume: Number.parseFloat(r[5]),
    }))
    .filter((c) => Number.isFinite(c.close));
}

async function fetchCoinbaseCandles(signal: AbortSignal): Promise<Candle[]> {
  const res = await fetch(
    'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60',
    { signal },
  );
  if (!res.ok) throw new Error(`Coinbase candles HTTP ${res.status}`);
  const rows = (await res.json()) as Array<
    [number, number, number, number, number, number]
  >;
  // Coinbase returns [time, low, high, open, close, volume] newest-first
  return rows
    .map((r) => ({
      time: r[0],
      low: r[1],
      high: r[2],
      open: r[3],
      close: r[4],
      volume: r[5],
    }))
    .filter((c) => Number.isFinite(c.close))
    .sort((a, b) => a.time - b.time)
    .slice(-MAX_CANDLES);
}

async function fetchRestTicker(
  signal: AbortSignal,
): Promise<{
  price: number;
  change24hPct: number | null;
  high24h: number | null;
  low24h: number | null;
}> {
  try {
    const res = await fetch(
      'https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT',
      { signal },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        lastPrice: string;
        priceChangePercent: string;
        highPrice: string;
        lowPrice: string;
      };
      const price = Number.parseFloat(data.lastPrice);
      if (Number.isFinite(price)) {
        return {
          price,
          change24hPct: Number.parseFloat(data.priceChangePercent),
          high24h: Number.parseFloat(data.highPrice),
          low24h: Number.parseFloat(data.lowPrice),
        };
      }
    }
  } catch {
    // Fallback to Coinbase REST stats
  }

  const cbRes = await fetch(
    'https://api.exchange.coinbase.com/products/BTC-USD/stats',
    { signal },
  );
  if (!cbRes.ok) throw new Error(`Coinbase stats HTTP ${cbRes.status}`);
  const stats = (await cbRes.json()) as {
    open: string;
    high: string;
    low: string;
    last: string;
  };
  const price = Number.parseFloat(stats.last);
  const open = Number.parseFloat(stats.open);
  if (!Number.isFinite(price)) throw new Error('Invalid Coinbase price');

  return {
    price,
    change24hPct:
      Number.isFinite(open) && open > 0 ? ((price - open) / open) * 100 : null,
    high24h: Number.isFinite(Number.parseFloat(stats.high))
      ? Number.parseFloat(stats.high)
      : null,
    low24h: Number.isFinite(Number.parseFloat(stats.low))
      ? Number.parseFloat(stats.low)
      : null,
  };
}

export function useBtcPrice(chimeEnabled = true): {
  marketRef: MutableRefObject<BtcMarketSnapshot>;
  hudState: BtcHudState;
} {
  const chimeEnabledRef = useRef(chimeEnabled);
  chimeEnabledRef.current = chimeEnabled;
  const marketRef = useRef<BtcMarketSnapshot>({
    price: null,
    prevPrice: null,
    change24hPct: null,
    high24h: null,
    low24h: null,
    candles: [],
    source: 'connecting',
    lastUpdateMs: 0,
    pulse: null,
  });

  const [hudState, setHudState] = useState<BtcHudState>({
    price: null,
    change24hPct: null,
    source: 'connecting',
    direction: 'flat',
  });

  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();

    let activeWs: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let wsConnectTimeout: number | null = null;
    let restPollTimer: number | null = null;
    let hudTimer: number | null = null;

    let provider: 'binance' | 'coinbase' = 'binance';
    let binanceFailures = 0;
    let backoffMs = 1000;
    let lastWsConnectedAt = 0;
    let lastHudSyncAt = 0;
    let lastPulseAt = 0;

    const priceSamples: Array<{ ts: number; price: number }> = [];

    const syncHudNow = () => {
      if (disposed || document.hidden) return;
      const snap = marketRef.current;
      const dir: BtcHudState['direction'] =
        snap.price !== null && snap.prevPrice !== null
          ? snap.price > snap.prevPrice
            ? 'up'
            : snap.price < snap.prevPrice
              ? 'down'
              : 'flat'
          : 'flat';

      setHudState({
        price: snap.price,
        change24hPct: snap.change24hPct,
        source: snap.source,
        direction: dir,
      });
      lastHudSyncAt = Date.now();
    };

    const scheduleHudSync = () => {
      if (document.hidden) return;
      const now = Date.now();
      if (now - lastHudSyncAt >= 500) {
        syncHudNow();
      } else if (hudTimer === null) {
        hudTimer = window.setTimeout(() => {
          hudTimer = null;
          syncHudNow();
        }, 500 - (now - lastHudSyncAt));
      }
    };

    const upsertCandleFromTick = (price: number, volumeDelta: number, nowMs: number) => {
      const minuteTime = Math.floor(nowMs / 60_000) * 60;
      const candles = marketRef.current.candles;
      const last = candles[candles.length - 1];

      if (!last) {
        candles.push({
          time: minuteTime,
          open: price,
          high: price,
          low: price,
          close: price,
          volume: Math.max(0, volumeDelta),
        });
      } else if (last.time === minuteTime) {
        last.high = Math.max(last.high, price);
        last.low = Math.min(last.low, price);
        last.close = price;
        if (Number.isFinite(volumeDelta) && volumeDelta > 0) {
          last.volume += volumeDelta;
        }
      } else if (minuteTime > last.time) {
        candles.push({
          time: minuteTime,
          open: last.close,
          high: Math.max(last.close, price),
          low: Math.min(last.close, price),
          close: price,
          volume: Math.max(0, volumeDelta),
        });
        if (candles.length > MAX_CANDLES) {
          candles.splice(0, candles.length - MAX_CANDLES);
        }
      }
    };

    const applyPriceTick = (
      nextPrice: number,
      source: BtcFeedSource,
      meta?: {
        change24hPct?: number | null;
        high24h?: number | null;
        low24h?: number | null;
        updateCandle?: boolean;
        volumeDelta?: number;
      },
    ) => {
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) return;
      const now = Date.now();
      const snap = marketRef.current;

      if (snap.price !== null && nextPrice !== snap.price) {
        snap.prevPrice = snap.price;
      }
      snap.price = nextPrice;
      snap.source = source;
      snap.lastUpdateMs = now;

      if (meta?.change24hPct !== undefined && meta.change24hPct !== null && Number.isFinite(meta.change24hPct)) {
        snap.change24hPct = meta.change24hPct;
      }
      if (meta?.high24h !== undefined && meta.high24h !== null && Number.isFinite(meta.high24h)) {
        snap.high24h = meta.high24h;
      }
      if (meta?.low24h !== undefined && meta.low24h !== null && Number.isFinite(meta.low24h)) {
        snap.low24h = meta.low24h;
      }
      if (meta?.updateCandle) {
        upsertCandleFromTick(nextPrice, meta.volumeDelta ?? 0, now);
      }

      // 10-second Pump/Dump detector
      priceSamples.push({ ts: now, price: nextPrice });
      while (priceSamples.length > 0 && now - priceSamples[0]!.ts > PULSE_WINDOW_MS) {
        priceSamples.shift();
      }
      const baseline = priceSamples[0];
      if (baseline && now - baseline.ts >= 3_000 && now - lastPulseAt >= PULSE_COOLDOWN_MS) {
        const ratio = (nextPrice - baseline.price) / baseline.price;
        if (Math.abs(ratio) >= PULSE_THRESHOLD) {
          const direction: 'pump' | 'dump' = ratio > 0 ? 'pump' : 'dump';
          snap.pulse = {
            direction,
            changePct: ratio * 100,
            ts: now,
          };
          lastPulseAt = now;
          if (chimeEnabledRef.current) {
            playPumpDumpChime(direction);
          }
        }
      }

      scheduleHudSync();
    };

    const upsertBinanceKline = (k: {
      t: number;
      o: string;
      h: string;
      l: string;
      c: string;
      v: string;
    }) => {
      const bar: Candle = {
        time: Math.floor(k.t / 1000),
        open: Number.parseFloat(k.o),
        high: Number.parseFloat(k.h),
        low: Number.parseFloat(k.l),
        close: Number.parseFloat(k.c),
        volume: Number.parseFloat(k.v),
      };
      if (!Number.isFinite(bar.close)) return;

      const candles = marketRef.current.candles;
      const last = candles[candles.length - 1];
      if (!last || bar.time > last.time) {
        candles.push(bar);
        if (candles.length > MAX_CANDLES) {
          candles.splice(0, candles.length - MAX_CANDLES);
        }
      } else if (bar.time === last.time) {
        candles[candles.length - 1] = bar;
      }
      marketRef.current.lastUpdateMs = Date.now();
    };

    const startRestFallback = () => {
      if (restPollTimer !== null || disposed) return;
      const poll = async () => {
        if (disposed) return;
        try {
          const data = await fetchRestTicker(controller.signal);
          if (disposed) return;
          applyPriceTick(data.price, 'rest', {
            change24hPct: data.change24hPct,
            high24h: data.high24h,
            low24h: data.low24h,
            updateCandle: true,
          });
        } catch {
          // Ignore transient REST errors
        }
      };
      void poll();
      restPollTimer = window.setInterval(() => {
        void poll();
      }, 5000);
    };

    const stopRestFallback = () => {
      if (restPollTimer !== null) {
        window.clearInterval(restPollTimer);
        restPollTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== null) return;
      if (Date.now() - lastWsConnectedAt > 6_000) {
        startRestFallback();
      }
      const delay = backoffMs;
      backoffMs = Math.min(15_000, backoffMs * 2);
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connectWs();
      }, delay);
    };

    const connectWs = () => {
      if (disposed) return;
      if (activeWs) {
        try {
          activeWs.close();
        } catch {
          // ignore
        }
        activeWs = null;
      }
      if (wsConnectTimeout !== null) {
        window.clearTimeout(wsConnectTimeout);
        wsConnectTimeout = null;
      }

      const currentProvider = provider;
      const url =
        currentProvider === 'binance'
          ? 'wss://stream.binance.com:9443/stream?streams=btcusdt@ticker/btcusdt@kline_1m'
          : 'wss://ws-feed.exchange.coinbase.com';

      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        if (currentProvider === 'binance') {
          binanceFailures++;
          if (binanceFailures >= 2) provider = 'coinbase';
        }
        scheduleReconnect();
        return;
      }

      activeWs = ws;
      let opened = false;

      wsConnectTimeout = window.setTimeout(() => {
        if (!opened && ws.readyState !== WebSocket.OPEN) {
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 4000);

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        opened = true;
        if (wsConnectTimeout !== null) {
          window.clearTimeout(wsConnectTimeout);
          wsConnectTimeout = null;
        }
        backoffMs = 1000;
        lastWsConnectedAt = Date.now();
        stopRestFallback();

        if (currentProvider === 'coinbase') {
          ws.send(
            JSON.stringify({
              type: 'subscribe',
              product_ids: ['BTC-USD'],
              channels: ['ticker'],
            }),
          );
        }
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(event.data as string) as Record<string, unknown>;
          if (currentProvider === 'binance') {
            const stream = payload.stream as string | undefined;
            const data = payload.data as Record<string, unknown> | undefined;
            if (!data) return;

            if (stream?.endsWith('@ticker')) {
              const price = Number.parseFloat(String(data.c ?? ''));
              const pct = Number.parseFloat(String(data.P ?? ''));
              const high = Number.parseFloat(String(data.h ?? ''));
              const low = Number.parseFloat(String(data.l ?? ''));
              applyPriceTick(price, 'binance', {
                change24hPct: Number.isFinite(pct) ? pct : null,
                high24h: Number.isFinite(high) ? high : null,
                low24h: Number.isFinite(low) ? low : null,
              });
            } else if (stream?.endsWith('@kline_1m') && data.k) {
              const k = data.k as {
                t: number;
                o: string;
                h: string;
                l: string;
                c: string;
                v: string;
              };
              upsertBinanceKline(k);
              const close = Number.parseFloat(k.c);
              if (Number.isFinite(close)) {
                applyPriceTick(close, 'binance');
              }
            }
          } else {
            if (payload.type === 'ticker') {
              const price = Number.parseFloat(String(payload.price ?? ''));
              const open24h = Number.parseFloat(String(payload.open_24h ?? ''));
              const high = Number.parseFloat(String(payload.high_24h ?? ''));
              const low = Number.parseFloat(String(payload.low_24h ?? ''));
              const volDelta = Number.parseFloat(String(payload.last_size ?? '0'));
              const pct =
                Number.isFinite(open24h) && open24h > 0
                  ? ((price - open24h) / open24h) * 100
                  : null;
              applyPriceTick(price, 'coinbase', {
                change24hPct: pct,
                high24h: Number.isFinite(high) ? high : null,
                low24h: Number.isFinite(low) ? low : null,
                updateCandle: true,
                volumeDelta: Number.isFinite(volDelta) ? volDelta : 0,
              });
            }
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onerror = () => {
        // Handled cleanly in onclose
      };

      ws.onclose = () => {
        if (wsConnectTimeout !== null) {
          window.clearTimeout(wsConnectTimeout);
          wsConnectTimeout = null;
        }
        if (disposed) return;

        if (currentProvider === 'binance' && !opened) {
          binanceFailures++;
          if (binanceFailures >= 2) {
            provider = 'coinbase';
            backoffMs = 500;
          }
        }
        scheduleReconnect();
      };
    };

    // Load initial 1m candle history client-side (Binance -> Coinbase fallback)
    const loadInitialData = async () => {
      try {
        const candles = await fetchBinanceCandles(controller.signal);
        if (disposed) return;
        if (candles.length > 0) {
          marketRef.current.candles = candles;
          const last = candles[candles.length - 1]!;
          if (marketRef.current.price === null) {
            marketRef.current.price = last.close;
          }
          marketRef.current.lastUpdateMs = Date.now();
          scheduleHudSync();
        }
      } catch {
        if (disposed) return;
        // Binance REST blocked/failed -> switch WS preference to Coinbase & fetch Coinbase candles
        provider = 'coinbase';
        try {
          const cbCandles = await fetchCoinbaseCandles(controller.signal);
          if (disposed) return;
          if (cbCandles.length > 0) {
            marketRef.current.candles = cbCandles;
            const last = cbCandles[cbCandles.length - 1]!;
            if (marketRef.current.price === null) {
              marketRef.current.price = last.close;
            }
            marketRef.current.lastUpdateMs = Date.now();
            scheduleHudSync();
          }
        } catch {
          // Will populate via live ticks or REST fallback
        }
      }

      if (!disposed) {
        connectWs();
        // Safety REST kickstart if WS takes > 6s
        window.setTimeout(() => {
          if (!disposed && marketRef.current.source === 'connecting') {
            startRestFallback();
          }
        }, 6000);
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        syncHudNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    void loadInitialData();

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controller.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsConnectTimeout !== null) window.clearTimeout(wsConnectTimeout);
      if (restPollTimer !== null) window.clearInterval(restPollTimer);
      if (hudTimer !== null) window.clearTimeout(hudTimer);
      if (activeWs) {
        activeWs.onclose = null;
        activeWs.onerror = null;
        activeWs.onmessage = null;
        activeWs.onopen = null;
        try {
          activeWs.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return { marketRef, hudState };
}
