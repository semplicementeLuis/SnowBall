import { OrbitControls, Stars } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { BillboardSlot, PlayerProfile, Vec3 } from '@snowglobe/shared';
import { type MutableRefObject, memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { BtcMarketSnapshot } from '../hooks/useBtcPrice';
import type { MinigameLiveRefState, PredictionSide } from '../hooks/useMinigames';
import type { IncomingSnowball, RemotePlayerData } from '../hooks/useMultiplayer';
import { ChristmasCenterpiece } from './ChristmasCenterpiece';
import { ChristmasLights } from './ChristmasLights';
import {
  FirstPersonController,
  type LocalPlayerPose,
  type TouchInputState,
} from './FirstPersonController';
import { CottageSmokeSystem, GingerbreadHouse } from './GingerbreadHouse';
import {
  type BirdLiveState,
  MinigameProps,
  createInitialBirdStates,
} from './MinigameProps';
import { PALETTE } from './palette';
import { COTTAGES, PLAYER_EYE_HEIGHT, PLAYER_SPAWN } from './plazaLayout';
import {
  type NpcSnowballThrow,
  PlazaDetails,
  type SnowmanNpcState,
  createInitialSnowmanStates,
} from './PlazaDetails';
import { LocalAvatar, RemoteAvatars } from './RemoteAvatars';
import { Snowballs } from './Snowballs';
import { Snowfall } from './Snowfall';
import { SnowglobeShell } from './SnowglobeShell';

export type CameraMode = 'first-person' | 'third-person' | 'orbit';
export type QualityMode = 'eco' | 'balanced' | 'high';

export const QUALITY_PRESETS: Record<
  QualityMode,
  {
    label: string;
    maxDpr: number;
    minDpr: number;
    targetFps: number;
    idleFps: number;
    shadows: boolean;
    shadowSize: number;
    snowCount: number;
    starCount: number;
    distantGlobes: boolean;
    pointLight: boolean;
  }
> = {
  eco: {
    label: 'GFX Eco',
    maxDpr: 1,
    minDpr: 0.75,
    targetFps: 30,
    idleFps: 20,
    shadows: false,
    shadowSize: 512,
    snowCount: 90,
    starCount: 300,
    distantGlobes: false,
    pointLight: false,
  },
  balanced: {
    label: 'GFX Balanced',
    maxDpr: 1.25,
    minDpr: 0.85,
    targetFps: 48,
    idleFps: 28,
    shadows: true,
    shadowSize: 512,
    snowCount: 160,
    starCount: 550,
    distantGlobes: true,
    pointLight: true,
  },
  high: {
    label: 'GFX High',
    maxDpr: 1.5,
    minDpr: 1.0,
    targetFps: 60,
    idleFps: 36,
    shadows: true,
    shadowSize: 512,
    snowCount: 220,
    starCount: 750,
    distantGlobes: true,
    pointLight: true,
  },
};

interface SnowglobeStageProps {
  profile: PlayerProfile | null;
  spectator: boolean;
  cameraMode: CameraMode;
  qualityMode: QualityMode;
  inputDisabled?: boolean;
  touchInputRef: MutableRefObject<TouchInputState>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  onPointerLockChange: (locked: boolean) => void;
  marketRef: MutableRefObject<BtcMarketSnapshot>;
  roster: Array<{ id: string; profile: PlayerProfile }>;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
  incomingSnowballsRef: MutableRefObject<IncomingSnowball[]>;
  mutedIds: Set<string>;
  globalUserCount: number;
  billboardSlots: BillboardSlot[];
  onOpenBillboardModal: () => void;
  throwTriggerRef: MutableRefObject<number>;
  onMove: (x: number, y: number, z: number, yaw: number) => void;
  onThrowRequest: () => void;
  onSnowballThrown: (origin: Vec3, direction: Vec3) => void;
  onHitScored: () => void;
  minigameRef: MutableRefObject<MinigameLiveRefState>;
  onStepPredictionPad: (side: PredictionSide) => void;
  onBirdHit: () => void;
}

const WARM_LIGHT_COLOR = new THREE.Color('#ffbe6b');
const PUMP_LIGHT_COLOR = new THREE.Color('#22c55e');
const DUMP_LIGHT_COLOR = new THREE.Color('#ef4444');

function AmbientBtcLight({
  marketRef,
}: {
  marketRef: MutableRefObject<BtcMarketSnapshot>;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const wasPulsingRef = useRef(false);

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;
    const pulse = marketRef.current.pulse;
    const now = Date.now();
    if (pulse && now - pulse.ts < 2500) {
      wasPulsingRef.current = true;
      const weight = 1 - (now - pulse.ts) / 2500;
      const target = pulse.direction === 'pump' ? PUMP_LIGHT_COLOR : DUMP_LIGHT_COLOR;
      light.color.copy(WARM_LIGHT_COLOR).lerp(target, weight * 0.85);
      light.intensity = 22 + weight * 18;
    } else if (wasPulsingRef.current) {
      wasPulsingRef.current = false;
      light.color.copy(WARM_LIGHT_COLOR);
      light.intensity = 22;
    }
  });

  return (
    <pointLight
      ref={lightRef}
      position={[0, 7, 1]}
      intensity={22}
      distance={28}
      decay={2}
      color="#ffbe6b"
    />
  );
}

/**
 * Industry-standard Render Pacer + Page Visibility Pause + Adaptive DPR + Smart Shadow Updater:
 * - Pauses rendering completely (0 FPS) when browser tab is hidden.
 * - Throttles background scene to 15 FPS while EntryOverlay is open.
 * - Caps FPS cleanly (30/48/60 FPS) so 120Hz/144Hz displays never cause thermal runaway.
 * - Automatically steps down to idleFps when the user hasn't interacted for 3 seconds.
 * - Monitors frame time and adapts DPR dynamically if the device struggles.
 * - Disables per-frame shadow map re-renders (`autoUpdate = false`) and refreshes shadows only when needed.
 */
function PerformanceController({
  qualityMode,
  isEntryOpen,
  rosterCount,
  localPoseRef,
}: {
  qualityMode: QualityMode;
  isEntryOpen: boolean;
  rosterCount: number;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
}) {
  const { gl, invalidate, setDpr } = useThree();
  const preset = QUALITY_PRESETS[qualityMode];

  const lastInteractionRef = useRef(performance.now());
  const currentDprRef = useRef(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
  const lastShadowUpdateRef = useRef(0);
  const shadowWarmupUntilRef = useRef(performance.now() + 3000);
  const lastPoseSigRef = useRef('');

  // Reset DPR & trigger shadow warmup whenever qualityMode or roster changes
  useEffect(() => {
    const targetDpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    currentDprRef.current = targetDpr;
    setDpr(targetDpr);

    gl.shadowMap.enabled = preset.shadows;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    shadowWarmupUntilRef.current = performance.now() + 2500;
  }, [gl, preset.maxDpr, preset.shadows, rosterCount, setDpr]);

  // Track user interaction for smart idle FPS step-down
  useEffect(() => {
    const markActive = () => {
      lastInteractionRef.current = performance.now();
    };
    window.addEventListener('pointermove', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('wheel', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    return () => {
      window.removeEventListener('pointermove', markActive);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('wheel', markActive);
      window.removeEventListener('touchstart', markActive);
    };
  }, []);

  // Controlled demand-mode rAF pacer + visibility pause + adaptive DPR
  useEffect(() => {
    let rafId = 0;
    let lastRenderAt = 0;
    let slowFrames = 0;
    let fastFrames = 0;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(tick);

      // Pause completely when tab is hidden (0% GPU)
      if (document.hidden) return;

      const isIdle = now - lastInteractionRef.current > 3000;
      const desiredFps = isEntryOpen
        ? 15
        : isIdle
          ? preset.idleFps
          : preset.targetFps;
      const frameBudgetMs = 1000 / desiredFps;

      // Slight 1ms tolerance to align smoothly with display vsync
      const elapsed = now - lastRenderAt;
      if (elapsed < frameBudgetMs - 1.2) return;

      // Adaptive DPR: if actual frame gap significantly exceeds budget while active, step DPR down
      if (!isEntryOpen && !isIdle && lastRenderAt > 0) {
        if (elapsed > frameBudgetMs * 1.45 && elapsed < 250) {
          slowFrames++;
          fastFrames = 0;
          if (slowFrames >= 25 && currentDprRef.current > preset.minDpr) {
            currentDprRef.current = Math.max(
              preset.minDpr,
              Number((currentDprRef.current - 0.15).toFixed(2)),
            );
            setDpr(currentDprRef.current);
            slowFrames = 0;
          }
        } else {
          slowFrames = Math.max(0, slowFrames - 1);
          fastFrames++;
          const ceiling = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
          if (fastFrames >= 240 && currentDprRef.current < ceiling) {
            currentDprRef.current = Math.min(
              ceiling,
              Number((currentDprRef.current + 0.1).toFixed(2)),
            );
            setDpr(currentDprRef.current);
            fastFrames = 0;
          }
        }
      }

      lastRenderAt = now;

      // Smart shadow updates: only re-render shadow map during warmup, or at 10Hz when player/peers move
      if (preset.shadows) {
        const lp = localPoseRef.current;
        const poseSig = `${lp.x.toFixed(2)}|${lp.y.toFixed(2)}|${lp.z.toFixed(2)}`;
        const moved = poseSig !== lastPoseSigRef.current;
        if (moved) lastPoseSigRef.current = poseSig;

        const inWarmup = now < shadowWarmupUntilRef.current;
        const shadowInterval = inWarmup ? 250 : moved || rosterCount > 0 ? 120 : 1500;
        if (now - lastShadowUpdateRef.current >= shadowInterval) {
          gl.shadowMap.needsUpdate = true;
          lastShadowUpdateRef.current = now;
        }
      }

      invalidate();
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        lastRenderAt = 0;
        invalidate();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    gl,
    invalidate,
    isEntryOpen,
    localPoseRef,
    preset.idleFps,
    preset.maxDpr,
    preset.minDpr,
    preset.shadows,
    preset.targetFps,
    rosterCount,
    setDpr,
  ]);

  return null;
}

function OrbitRig() {
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(0, 19, 48);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 44;
      camera.updateProjectionMatrix();
    }
  }, [camera]);

  return (
    <OrbitControls
      enableDamping
      dampingFactor={0.07}
      minDistance={9}
      maxDistance={72}
      maxPolarAngle={Math.PI / 2 - 0.04}
      target={[0, 4.5, 0]}
    />
  );
}

export const SnowglobeStage = memo(function SnowglobeStage({
  profile,
  spectator,
  cameraMode,
  qualityMode,
  inputDisabled = false,
  touchInputRef,
  localPoseRef,
  onPointerLockChange,
  marketRef,
  roster,
  remotePlayersRef,
  incomingSnowballsRef,
  mutedIds,
  globalUserCount,
  billboardSlots,
  onOpenBillboardModal,
  throwTriggerRef,
  onMove,
  onThrowRequest,
  onSnowballThrown,
  onHitScored,
  minigameRef,
  onStepPredictionPad,
  onBirdHit,
}: SnowglobeStageProps) {
  const snowmanHitMapRef = useRef<Record<number, number>>({});
  const snowmanStatesRef = useRef<SnowmanNpcState[]>(createInitialSnowmanStates());
  const npcSnowballsRef = useRef<NpcSnowballThrow[]>([]);
  const birdsRef = useRef<BirdLiveState[]>(createInitialBirdStates());
  const [webglLost, setWebglLost] = useState(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const preset = QUALITY_PRESETS[qualityMode];

  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;

    const handleLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleRestored = () => {
      setWebglLost(false);
    };

    el.addEventListener('webglcontextlost', handleLost);
    el.addEventListener('webglcontextrestored', handleRestored);
    return () => {
      el.removeEventListener('webglcontextlost', handleLost);
      el.removeEventListener('webglcontextrestored', handleRestored);
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop="demand"
        shadows={preset.shadows}
        dpr={[preset.minDpr, preset.maxDpr]}
        camera={{
          position: [PLAYER_SPAWN.x, PLAYER_EYE_HEIGHT, PLAYER_SPAWN.z],
          fov: 62,
          near: 0.2,
          far: 185,
        }}
        gl={{
          antialias: qualityMode !== 'eco',
          powerPreference: 'default',
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          canvasElRef.current = gl.domElement;
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
        }}
        className="h-full w-full"
      >
        <PerformanceController
          qualityMode={qualityMode}
          isEntryOpen={profile === null}
          rosterCount={roster.length}
          localPoseRef={localPoseRef}
        />

        <color attach="background" args={[PALETTE.skyNight]} />
        <fog attach="fog" args={[PALETTE.fogNight, 55, 165]} />

        <Stars
          radius={95}
          depth={45}
          count={preset.starCount}
          factor={4}
          saturation={0.25}
          fade
          speed={0.4}
        />

        {/* Cozy Christmas Lighting Rig */}
        <hemisphereLight args={['#9ec8ff', '#ffe2c2', 0.95]} />

        <directionalLight
          position={[16, 28, 18]}
          intensity={1.35}
          color="#fff4e0"
          castShadow={preset.shadows}
          shadow-mapSize={[preset.shadowSize, preset.shadowSize]}
          shadow-camera-left={-22}
          shadow-camera-right={22}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-bias={-0.0005}
        />

        <directionalLight
          position={[-18, 14, -16]}
          intensity={0.45}
          color="#7db7ff"
        />

        {preset.pointLight && <AmbientBtcLight marketRef={marketRef} />}

        {/* Snowglobe World */}
        <SnowglobeShell
          globalUserCount={globalUserCount}
          showDistantGlobes={preset.distantGlobes}
        />
        <Snowfall count={preset.snowCount} />

        {/* 6 Gingerbread & Chocolate Village Cottages (Merged GLBs + 1 Instanced Smoke System) */}
        {COTTAGES.map((cottage, idx) => (
          <GingerbreadHouse
            key={idx}
            position={cottage.pos}
            rotationY={cottage.rotY}
            scale={cottage.scale}
            variant={cottage.variant}
          />
        ))}
        <CottageSmokeSystem cottages={COTTAGES} />

        <ChristmasCenterpiece marketRef={marketRef} />
        <ChristmasLights />
        <MinigameProps
          localPoseRef={localPoseRef}
          minigameRef={minigameRef}
          birdsRef={birdsRef}
          spectator={spectator}
          onStepPad={onStepPredictionPad}
        />
        <PlazaDetails
          snowmanHitMapRef={snowmanHitMapRef}
          snowmanStatesRef={snowmanStatesRef}
          npcSnowballsRef={npcSnowballsRef}
          localPoseRef={localPoseRef}
          remotePlayersRef={remotePlayersRef}
        />

        {/* Local Player Avatar (visible in 3rd-Person and Orbit modes) */}
        {profile !== null && !spectator && (
          <LocalAvatar
            profile={profile}
            localPoseRef={localPoseRef}
            throwTriggerRef={throwTriggerRef}
            visible={cameraMode !== 'first-person'}
          />
        )}

        {/* Multiplayer Remote Avatars & Snowball Fight */}
        <RemoteAvatars
          roster={roster}
          remotePlayersRef={remotePlayersRef}
          localPoseRef={localPoseRef}
          mutedIds={mutedIds}
        />
        <Snowballs
          localPoseRef={localPoseRef}
          remotePlayersRef={remotePlayersRef}
          incomingSnowballsRef={incomingSnowballsRef}
          npcSnowballsRef={npcSnowballsRef}
          snowmanStatesRef={snowmanStatesRef}
          snowmanHitMapRef={snowmanHitMapRef}
          throwTriggerRef={throwTriggerRef}
          birdsRef={birdsRef}
          onSnowballThrown={onSnowballThrown}
          onHitScored={onHitScored}
          onBirdHit={onBirdHit}
        />

        <FirstPersonController
          active={cameraMode !== 'orbit'}
          viewMode={cameraMode === 'third-person' ? 'third-person' : 'first-person'}
          disabled={inputDisabled}
          touchInputRef={touchInputRef}
          localPoseRef={localPoseRef}
          onPointerLockChange={onPointerLockChange}
          onMove={onMove}
          onThrowSnowball={onThrowRequest}
        />

        {cameraMode === 'orbit' && <OrbitRig />}
      </Canvas>

      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#091329]/75 p-4">
          <div className="max-w-sm rounded-3xl border-[3px] border-[#5E341E] bg-[#FFF7E8] p-6 text-center text-[#3B1E10] shadow-[0_8px_0_#3B1E10]">
            <h2 className="font-display text-xl font-bold">Graphics context interrupted</h2>
            <p className="mt-2 text-xs font-bold text-[#6E4226]">
              Your browser paused WebGL rendering. Waiting for automatic restore or reload below.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-display toy-gloss mt-4 rounded-2xl border-2 border-[#8D1919] bg-[#D62828] px-4 py-2 text-sm font-bold text-[#FFF7E8] shadow-[0_4px_0_#7A1414]"
            >
              Reload Scene
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
