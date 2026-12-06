import { type MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  playMinigameLoss,
  playMinigameWin,
  playPadPress,
  playTargetBell,
} from '../scene/footsteps';
import type { BtcMarketSnapshot } from './useBtcPrice';

export type PredictionSide = 'long' | 'short';
export type StakeOption = 50 | 100 | 250 | 'all';

export interface ActivePrediction {
  side: PredictionSide;
  stake: number;
  entryPrice: number;
  startedAt: number;
  endsAt: number;
}

export interface MinigameOutcome {
  id: number;
  type: 'win' | 'loss' | 'push' | 'target' | 'reset' | 'info';
  amount: number;
  message: string;
  ts: number;
}

export interface MinigameHudState {
  balance: number;
  stakeOption: StakeOption;
  activeBet: ActivePrediction | null;
  currentPrice: number | null;
  resetRemainingSec: number | null;
  betRemainingSec: number | null;
  lastOutcome: MinigameOutcome | null;
  wins: number;
  losses: number;
  targetHits: number;
}

export interface MinigameLiveRefState {
  balance: number;
  activeBet: ActivePrediction | null;
  resetAtMs: number | null;
  lastOutcome: MinigameOutcome | null;
}

export const INITIAL_SNOWCOINS = 1000;
export const PREDICTION_ROUND_MS = 15_000;
export const ZERO_RESET_DELAY_MS = 25_000;
export const STAKE_OPTIONS: readonly StakeOption[] = [50, 100, 250, 'all'];

const STORAGE_KEY = 'snowglobe_minigames_v1';

interface PersistedState {
  balance: number;
  resetAtMs: number | null;
  wins: number;
  losses: number;
  targetHits: number;
}

function loadPersistedState(): PersistedState {
  const fallback: PersistedState = {
    balance: INITIAL_SNOWCOINS,
    resetAtMs: null,
    wins: 0,
    losses: 0,
    targetHits: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const balance =
      typeof parsed.balance === 'number' && Number.isFinite(parsed.balance) && parsed.balance >= 0
        ? Math.floor(parsed.balance)
        : INITIAL_SNOWCOINS;
    const resetAtMs =
      typeof parsed.resetAtMs === 'number' && Number.isFinite(parsed.resetAtMs)
        ? parsed.resetAtMs
        : balance === 0
          ? Date.now() + ZERO_RESET_DELAY_MS
          : null;
    return {
      balance,
      resetAtMs,
      wins: typeof parsed.wins === 'number' ? Math.max(0, Math.floor(parsed.wins)) : 0,
      losses: typeof parsed.losses === 'number' ? Math.max(0, Math.floor(parsed.losses)) : 0,
      targetHits:
        typeof parsed.targetHits === 'number' ? Math.max(0, Math.floor(parsed.targetHits)) : 0,
    };
  } catch {
    return fallback;
  }
}

function savePersistedState(state: PersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function useMinigames(marketRef: MutableRefObject<BtcMarketSnapshot>): {
  hudState: MinigameHudState;
  minigameRef: MutableRefObject<MinigameLiveRefState>;
  setStakeOption: (option: StakeOption) => void;
  placePrediction: (side: PredictionSide) => void;
  onTargetHit: () => void;
} {
  const initialRef = useRef<PersistedState | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadPersistedState();
  }

  const balanceRef = useRef(initialRef.current.balance);
  const resetAtMsRef = useRef<number | null>(initialRef.current.resetAtMs);
  const winsRef = useRef(initialRef.current.wins);
  const lossesRef = useRef(initialRef.current.losses);
  const targetHitsRef = useRef(initialRef.current.targetHits);

  const stakeOptionRef = useRef<StakeOption>(100);
  const activeBetRef = useRef<ActivePrediction | null>(null);
  const lastOutcomeRef = useRef<MinigameOutcome | null>(null);
  const outcomeSeqRef = useRef(0);
  const targetStreakRef = useRef({ count: 0, lastHitMs: 0 });

  const minigameRef = useRef<MinigameLiveRefState>({
    balance: balanceRef.current,
    activeBet: null,
    resetAtMs: resetAtMsRef.current,
    lastOutcome: null,
  });

  const buildHudState = useCallback((): MinigameHudState => {
    const now = Date.now();
    const bet = activeBetRef.current;
    const resetAt = resetAtMsRef.current;
    return {
      balance: balanceRef.current,
      stakeOption: stakeOptionRef.current,
      activeBet: bet,
      currentPrice: marketRef.current.price,
      betRemainingSec: bet ? Math.max(0, Math.ceil((bet.endsAt - now) / 1000)) : null,
      resetRemainingSec:
        resetAt !== null && balanceRef.current === 0 && !bet
          ? Math.max(0, Math.ceil((resetAt - now) / 1000))
          : null,
      lastOutcome: lastOutcomeRef.current,
      wins: winsRef.current,
      losses: lossesRef.current,
      targetHits: targetHitsRef.current,
    };
  }, [marketRef]);

  const [hudState, setHudState] = useState<MinigameHudState>(buildHudState);

  const syncAll = useCallback(() => {
    minigameRef.current = {
      balance: balanceRef.current,
      activeBet: activeBetRef.current,
      resetAtMs: resetAtMsRef.current,
      lastOutcome: lastOutcomeRef.current,
    };
    savePersistedState({
      balance: balanceRef.current,
      resetAtMs: resetAtMsRef.current,
      wins: winsRef.current,
      losses: lossesRef.current,
      targetHits: targetHitsRef.current,
    });
    setHudState(buildHudState());
  }, [buildHudState]);

  const pushOutcome = useCallback(
    (type: MinigameOutcome['type'], amount: number, message: string) => {
      outcomeSeqRef.current += 1;
      lastOutcomeRef.current = {
        id: outcomeSeqRef.current,
        type,
        amount,
        message,
        ts: Date.now(),
      };
    },
    [],
  );

  const setStakeOption = useCallback(
    (option: StakeOption) => {
      stakeOptionRef.current = option;
      setHudState(buildHudState());
    },
    [buildHudState],
  );

  const placePrediction = useCallback(
    (side: PredictionSide) => {
      if (activeBetRef.current !== null) return;
      if (balanceRef.current <= 0) return;

      const entryPrice = marketRef.current.price;
      if (entryPrice === null || !Number.isFinite(entryPrice)) {
        pushOutcome('info', 0, 'Waiting for live BTC price...');
        syncAll();
        return;
      }

      const wager =
        stakeOptionRef.current === 'all'
          ? balanceRef.current
          : Math.min(balanceRef.current, stakeOptionRef.current);
      if (wager <= 0) return;

      const now = Date.now();
      balanceRef.current -= wager;
      resetAtMsRef.current = null;
      activeBetRef.current = {
        side,
        stake: wager,
        entryPrice,
        startedAt: now,
        endsAt: now + PREDICTION_ROUND_MS,
      };
      playPadPress(side);
      syncAll();
    },
    [marketRef, pushOutcome, syncAll],
  );

  const onTargetHit = useCallback(() => {
    const now = Date.now();
    if (now - targetStreakRef.current.lastHitMs < 7500) {
      targetStreakRef.current.count += 1;
    } else {
      targetStreakRef.current.count = 1;
    }
    targetStreakRef.current.lastHitMs = now;

    const streak = targetStreakRef.current.count;
    const reward = Math.min(50, 25 + (streak - 1) * 10);
    balanceRef.current += reward;
    targetHitsRef.current += 1;
    resetAtMsRef.current = null;

    playTargetBell(streak);
    pushOutcome(
      'target',
      reward,
      streak >= 2 ? `Bullseye x${streak}! +${reward}` : `Target Hit! +${reward}`,
    );
    syncAll();
  }, [pushOutcome, syncAll]);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      let changed = false;

      // 1. Resolve active prediction if timer elapsed
      const bet = activeBetRef.current;
      if (bet && now >= bet.endsAt) {
        const exitPrice = marketRef.current.price ?? bet.entryPrice;
        activeBetRef.current = null;
        changed = true;

        if (exitPrice === bet.entryPrice) {
          balanceRef.current += bet.stake;
          pushOutcome('push', 0, 'Flat price — stake refunded');
        } else {
          const won =
            (bet.side === 'long' && exitPrice > bet.entryPrice) ||
            (bet.side === 'short' && exitPrice < bet.entryPrice);
          if (won) {
            balanceRef.current += bet.stake * 2;
            winsRef.current += 1;
            playMinigameWin();
            pushOutcome(
              'win',
              bet.stake,
              `${bet.side === 'long' ? 'LONG' : 'SHORT'} won! +${bet.stake}`,
            );
          } else {
            lossesRef.current += 1;
            playMinigameLoss();
            pushOutcome(
              'loss',
              -bet.stake,
              `${bet.side === 'long' ? 'LONG' : 'SHORT'} missed! -${bet.stake}`,
            );
            if (balanceRef.current <= 0) {
              balanceRef.current = 0;
              resetAtMsRef.current = now + ZERO_RESET_DELAY_MS;
            }
          }
        }
      }

      // 2. Check zero-balance auto-reset timer
      if (
        balanceRef.current === 0 &&
        activeBetRef.current === null &&
        resetAtMsRef.current !== null &&
        now >= resetAtMsRef.current
      ) {
        balanceRef.current = INITIAL_SNOWCOINS;
        resetAtMsRef.current = null;
        playMinigameWin();
        pushOutcome('reset', INITIAL_SNOWCOINS, `Refilled +${INITIAL_SNOWCOINS}`);
        changed = true;
      }

      // 3. Clear stale outcome banner after 4.5s
      if (lastOutcomeRef.current && now - lastOutcomeRef.current.ts > 4500) {
        lastOutcomeRef.current = null;
        changed = true;
      }

      if (changed) {
        syncAll();
      } else if (activeBetRef.current !== null || resetAtMsRef.current !== null) {
        setHudState(buildHudState());
      }
    };

    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [buildHudState, marketRef, pushOutcome, syncAll]);

  return {
    hudState,
    minigameRef,
    setStakeOption,
    placePrediction,
    onTargetHit,
  };
}
