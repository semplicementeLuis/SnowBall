import {
  BILLBOARD_SLOTS_COUNT,
  SNOWBALL_COOLDOWN_MS,
  type BillboardSlot,
  type PlayerProfile,
} from '@snowglobe/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BillboardModal } from './components/BillboardModal';
import { EntryOverlay } from './components/EntryOverlay';
import { PlazaHud } from './components/PlazaHud';
import { TouchControls } from './components/TouchControls';
import { useBtcPrice } from './hooks/useBtcPrice';
import { useMinigames } from './hooks/useMinigames';
import { useMultiplayer } from './hooks/useMultiplayer';
import type {
  LocalPlayerPose,
  TouchInputState,
} from './scene/FirstPersonController';
import { setFootstepsMuted } from './scene/footsteps';
import { PLAYER_SPAWN } from './scene/plazaLayout';
import {
  type CameraMode,
  type QualityMode,
  SnowglobeStage,
} from './scene/SnowglobeStage';

type ServerStatus = 'checking' | 'online' | 'offline';

const QUALITY_STORAGE_KEY = 'snowglobe_quality_v1';

function detectInitialQuality(): QualityMode {
  if (typeof window === 'undefined') return 'balanced';
  try {
    const saved = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (saved === 'eco' || saved === 'balanced' || saved === 'high') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  const isTouch =
    window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  const lowMem =
    'deviceMemory' in navigator &&
    typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

  if (isTouch || prefersReducedMotion || lowCores || lowMem) {
    return 'eco';
  }
  return 'balanced';
}

export function App() {
  const [serverStatus, setServerStatus] = useState<ServerStatus>('checking');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [qualityMode, setQualityMode] = useState<QualityMode>(detectInitialQuality);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [chatFocused, setChatFocused] = useState(false);
  const [billboardModalOpen, setBillboardModalOpen] = useState(false);
  const [billboardSlots, setBillboardSlots] = useState<BillboardSlot[]>(() =>
    Array.from({ length: BILLBOARD_SLOTS_COUNT }, (_, idx) => ({
      slotId: idx + 1,
      status: 'empty' as const,
    })),
  );
  const [snowballHits, setSnowballHits] = useState(0);

  const { marketRef, hudState } = useBtcPrice(profile !== null);
  const minigames = useMinigames(marketRef);
  const multiplayer = useMultiplayer(profile);

  const { sendChat, sendMove, sendReaction, sendSnowballThrow, toggleMute } = multiplayer;

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const throwTriggerRef = useRef(0);
  const lastThrowAtRef = useRef(0);

  const localPoseRef = useRef<LocalPlayerPose>({
    x: PLAYER_SPAWN.x,
    y: 0,
    z: PLAYER_SPAWN.z,
    yaw: PLAYER_SPAWN.yaw,
    pitch: -0.04,
  });

  const touchInputRef = useRef<TouchInputState>({
    moveX: 0,
    moveZ: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    jumpRequested: false,
    throwRequested: false,
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setServerStatus(res.ok ? 'online' : 'offline');
      })
      .catch(() => {
        if (!active) return;
        setServerStatus('offline');
      });

    fetch('/api/billboards', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { slots?: BillboardSlot[] } | null) => {
        if (!active || !data?.slots?.length) return;
        setBillboardSlots(data.slots);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (multiplayer.liveBillboards && multiplayer.liveBillboards.length > 0) {
      setBillboardSlots(multiplayer.liveBillboards);
    }
  }, [multiplayer.liveBillboards]);

  useEffect(() => {
    if (multiplayer.connected) {
      setServerStatus('online');
    }
  }, [multiplayer.connected]);

  const handleEnter = useCallback((chosenProfile: PlayerProfile) => {
    setProfile(chosenProfile);
    setCameraMode('first-person');
  }, []);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) =>
      prev === 'first-person'
        ? 'third-person'
        : prev === 'third-person'
          ? 'orbit'
          : 'first-person',
    );
  }, []);

  const handleSetQualityMode = useCallback((next: QualityMode) => {
    setQualityMode(next);
    try {
      localStorage.setItem(QUALITY_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSetSoundMuted = useCallback((next: boolean) => {
    setSoundMuted(next);
    setFootstepsMuted(next);
  }, []);

  const toggleSoundMute = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      setFootstepsMuted(next);
      return next;
    });
  }, []);

  const handleThrowRequest = useCallback(() => {
    if (!profile || multiplayer.spectator) return;
    const now = performance.now();
    if (now - lastThrowAtRef.current < SNOWBALL_COOLDOWN_MS) return;
    lastThrowAtRef.current = now;
    throwTriggerRef.current += 1;
  }, [multiplayer.spectator, profile]);

  const handleHitScored = useCallback(() => {
    setSnowballHits((prev) => prev + 1);
  }, []);

  const openBillboardModal = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setBillboardModalOpen(true);
  }, []);

  const handleCloseBillboardModal = useCallback(() => {
    setBillboardModalOpen(false);
  }, []);

  const handleSendChat = useCallback(
    (text: string) => {
      sendChat(text, false);
    },
    [sendChat],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (isTyping || !profile || billboardModalOpen) {
        return;
      }

      if (e.code === 'Enter' && !multiplayer.spectator) {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        chatInputRef.current?.focus();
        return;
      }

      if (e.code === 'KeyC') {
        toggleCameraMode();
      } else if (e.code === 'KeyM') {
        toggleSoundMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    billboardModalOpen,
    multiplayer.spectator,
    profile,
    toggleCameraMode,
    toggleSoundMute,
  ]);

  const inputDisabled =
    profile === null || chatFocused || billboardModalOpen || multiplayer.spectator;

  return (
    <div className="relative h-full w-full select-none">
      <SnowglobeStage
        profile={profile}
        spectator={multiplayer.spectator}
        cameraMode={cameraMode}
        qualityMode={qualityMode}
        inputDisabled={inputDisabled}
        touchInputRef={touchInputRef}
        localPoseRef={localPoseRef}
        onPointerLockChange={setIsPointerLocked}
        marketRef={marketRef}
        roster={multiplayer.roster}
        remotePlayersRef={multiplayer.remotePlayersRef}
        incomingSnowballsRef={multiplayer.incomingSnowballsRef}
        mutedIds={multiplayer.mutedIds}
        globalUserCount={multiplayer.globalStats.totalUsers}
        billboardSlots={billboardSlots}
        onOpenBillboardModal={openBillboardModal}
        throwTriggerRef={throwTriggerRef}
        onMove={sendMove}
        onThrowRequest={handleThrowRequest}
        onSnowballThrown={sendSnowballThrow}
        onHitScored={handleHitScored}
        minigameRef={minigames.minigameRef}
        onStepPredictionPad={minigames.placePrediction}
        onTargetHit={minigames.onTargetHit}
      />

      {/* Crisp snow-dot center reticle when pointer-locked */}
      {profile !== null && cameraMode !== 'orbit' && isPointerLocked && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFF9F0] shadow ring-2 ring-[#381E11]/75" />
      )}

      {/* Entry Screen (clean, no competing HUD behind it) */}
      {profile === null && <EntryOverlay onEnter={handleEnter} />}

      {/* Minimal In-Game HUD */}
      {profile !== null && (
        <>
          <PlazaHud
            profile={profile}
            serverStatus={serverStatus}
            btcPrice={hudState.price}
            btcChange24hPct={hudState.change24hPct}
            btcDirection={hudState.direction}
            connected={multiplayer.connected}
            globeId={multiplayer.globeId}
            spectator={multiplayer.spectator}
            maxUsersPerGlobe={multiplayer.maxUsersPerGlobe}
            roster={multiplayer.roster}
            mutedIds={multiplayer.mutedIds}
            onToggleMute={toggleMute}
            snowballHits={snowballHits}
            chatLog={multiplayer.chatLog}
            chatInputRef={chatInputRef}
            onChatFocusChange={setChatFocused}
            onSendChat={handleSendChat}
            onSendReaction={sendReaction}
            soundMuted={soundMuted}
            onSetSoundMuted={handleSetSoundMuted}
            cameraMode={cameraMode}
            onSetCameraMode={setCameraMode}
            qualityMode={qualityMode}
            onSetQualityMode={handleSetQualityMode}
            isPointerLocked={isPointerLocked}
            minigameHud={minigames.hudState}
            onSetStakeOption={minigames.setStakeOption}
          />

          <TouchControls
            active={cameraMode !== 'orbit' && !inputDisabled}
            touchInputRef={touchInputRef}
          />
        </>
      )}

      <BillboardModal
        open={billboardModalOpen}
        onClose={handleCloseBillboardModal}
        initialSlots={billboardSlots}
      />
    </div>
  );
}
