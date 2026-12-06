import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { MinigameLiveRefState, PredictionSide } from '../hooks/useMinigames';
import type { LocalPlayerPose } from './FirstPersonController';
import { PALETTE } from './palette';
import { PREDICTION_PADS } from './plazaLayout';

export interface BirdLiveState {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  state: 'flying' | 'falling' | 'respawning';
  hitAtMs: number;
  respawnAtMs: number;
}

interface BirdFlightConfig {
  id: number;
  radiusX: number;
  radiusZ: number;
  centerX: number;
  centerZ: number;
  baseY: number;
  bobAmp: number;
  speed: number;
  phase: number;
  bodyColor: string;
  wingColor: string;
  bellyColor: string;
}

const BIRD_CONFIGS: readonly BirdFlightConfig[] = [
  {
    id: 0,
    radiusX: 7.5,
    radiusZ: 6.0,
    centerX: 0,
    centerZ: -1.0,
    baseY: 4.8,
    bobAmp: 0.45,
    speed: 0.48,
    phase: 0,
    bodyColor: '#e53935', // Festive Red Cardinal
    wingColor: '#b71c1c',
    bellyColor: '#fff3e0',
  },
  {
    id: 1,
    radiusX: 9.5,
    radiusZ: 8.5,
    centerX: 0.5,
    centerZ: 0.5,
    baseY: 5.6,
    bobAmp: 0.55,
    speed: -0.39,
    phase: 1.7,
    bodyColor: '#f59e0b', // Golden Finch
    wingColor: '#b45309',
    bellyColor: '#fef3c7',
  },
  {
    id: 2,
    radiusX: 6.2,
    radiusZ: 8.0,
    centerX: -1.0,
    centerZ: 1.5,
    baseY: 4.4,
    bobAmp: 0.4,
    speed: 0.56,
    phase: 3.3,
    bodyColor: '#0ea5e9', // Frost Bluejay
    wingColor: '#0369a1',
    bellyColor: '#e0f2fe',
  },
  {
    id: 3,
    radiusX: 10.5,
    radiusZ: 6.8,
    centerX: 0,
    centerZ: -2.0,
    baseY: 6.2,
    bobAmp: 0.6,
    speed: -0.44,
    phase: 4.9,
    bodyColor: '#10b981', // Emerald Robin
    wingColor: '#047857',
    bellyColor: '#d1fae5',
  },
];

export function createInitialBirdStates(): BirdLiveState[] {
  return BIRD_CONFIGS.map((cfg) => ({
    id: cfg.id,
    x: cfg.centerX + Math.cos(cfg.phase) * cfg.radiusX,
    y: cfg.baseY,
    z: cfg.centerZ + Math.sin(cfg.phase) * cfg.radiusZ,
    vy: 0,
    state: 'flying',
    hitAtMs: 0,
    respawnAtMs: 0,
  }));
}

function createPadSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded pill card
    const r = 34;
    ctx.beginPath();
    ctx.roundRect(12, 12, canvas.width - 24, canvas.height - 24, r);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#FFF9F0';
    ctx.fillText(title, canvas.width / 2, 78);

    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#FFE8A3';
    ctx.fillText(subtitle, canvas.width / 2, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function SkyBird({
  config,
  birdsRef,
}: {
  config: BirdFlightConfig;
  birdsRef: MutableRefObject<BirdLiveState[]>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const now = Date.now();
    const bird = birdsRef.current[config.id];
    const group = groupRef.current;
    if (!bird || !group) return;

    if (bird.state === 'respawning') {
      if (now >= bird.respawnAtMs) {
        bird.state = 'flying';
        bird.vy = 0;
      } else {
        group.visible = false;
        return;
      }
    }

    if (bird.state === 'flying') {
      group.visible = true;
      const angle = t * config.speed + config.phase;
      const nextX = config.centerX + Math.cos(angle) * config.radiusX;
      const nextZ = config.centerZ + Math.sin(angle) * config.radiusZ;
      const nextY = config.baseY + Math.sin(t * 2.1 + config.phase) * config.bobAmp;

      // Tangent direction for heading
      const vx = -Math.sin(angle) * config.radiusX * config.speed;
      const vz = Math.cos(angle) * config.radiusZ * config.speed;
      const heading = Math.atan2(vx, vz);

      bird.x = nextX;
      bird.y = nextY;
      bird.z = nextZ;

      group.position.set(nextX, nextY, nextZ);
      group.rotation.set(0, heading, Math.sin(t * 2.1 + config.phase) * 0.08);

      const flap = Math.sin(t * 13.5 + config.phase) * 0.68;
      if (leftWingRef.current) leftWingRef.current.rotation.z = flap;
      if (rightWingRef.current) rightWingRef.current.rotation.z = -flap;
    } else if (bird.state === 'falling') {
      group.visible = true;
      bird.vy -= 14.5 * dt;
      bird.y += bird.vy * dt;

      if (bird.y <= 0.25) {
        bird.y = 0.25;
        bird.vy = 0;
        if (now - bird.hitAtMs > 1800) {
          bird.state = 'respawning';
          group.visible = false;
          return;
        }
      }

      group.position.set(bird.x, bird.y, bird.z);
      if (bird.y > 0.26) {
        group.rotation.x += dt * 7.5;
        group.rotation.z += dt * 9.0;
      }
      if (leftWingRef.current) leftWingRef.current.rotation.z = 0.55;
      if (rightWingRef.current) rightWingRef.current.rotation.z = -0.55;
    }
  });

  return (
    <group ref={groupRef} scale={1.15}>
      {/* Body */}
      <mesh castShadow>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color={config.bodyColor} roughness={0.45} />
      </mesh>
      {/* Belly */}
      <mesh position={[0, -0.05, 0.06]}>
        <sphereGeometry args={[0.21, 10, 8]} />
        <meshStandardMaterial color={config.bellyColor} roughness={0.55} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.16, 0.22]} castShadow>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial color={config.bodyColor} roughness={0.45} />
      </mesh>
      {/* Beak */}
      <mesh position={[0, 0.14, 0.39]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.055, 0.16, 6]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.4} />
      </mesh>
      {/* Tail */}
      <mesh position={[0, 0.05, -0.32]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[0.18, 0.04, 0.28]} />
        <meshStandardMaterial color={config.wingColor} roughness={0.5} />
      </mesh>
      {/* Left Wing */}
      <group ref={leftWingRef} position={[0.18, 0.05, 0]}>
        <mesh position={[0.22, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.04, 0.22]} />
          <meshStandardMaterial color={config.wingColor} roughness={0.45} />
        </mesh>
      </group>
      {/* Right Wing */}
      <group ref={rightWingRef} position={[-0.18, 0.05, 0]}>
        <mesh position={[-0.22, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.04, 0.22]} />
          <meshStandardMaterial color={config.wingColor} roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

export function MinigameProps({
  localPoseRef,
  minigameRef,
  birdsRef,
  spectator,
  onStepPad,
}: {
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  minigameRef: MutableRefObject<MinigameLiveRefState>;
  birdsRef: MutableRefObject<BirdLiveState[]>;
  spectator: boolean;
  onStepPad: (side: PredictionSide) => void;
}) {
  return (
    <group>
      <PredictionPad
        side="long"
        position={[PREDICTION_PADS.long.x, 0.08, PREDICTION_PADS.long.z]}
        localPoseRef={localPoseRef}
        minigameRef={minigameRef}
        spectator={spectator}
        onStepPad={onStepPad}
      />
      <PredictionPad
        side="short"
        position={[PREDICTION_PADS.short.x, 0.08, PREDICTION_PADS.short.z]}
        localPoseRef={localPoseRef}
        minigameRef={minigameRef}
        spectator={spectator}
        onStepPad={onStepPad}
      />
      {BIRD_CONFIGS.map((cfg) => (
        <SkyBird key={cfg.id} config={cfg} birdsRef={birdsRef} />
      ))}
    </group>
  );
}

function PredictionPad({
  side,
  position,
  localPoseRef,
  minigameRef,
  spectator,
  onStepPad,
}: {
  side: PredictionSide;
  position: [number, number, number];
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  minigameRef: MutableRefObject<MinigameLiveRefState>;
  spectator: boolean;
  onStepPad: (side: PredictionSide) => void;
}) {
  const buttonGroupRef = useRef<THREE.Group>(null);
  const buttonMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const signRef = useRef<THREE.Mesh>(null);
  const wasInsideRef = useRef(false);
  const lastTriggerAtRef = useRef(0);
  const pressRef = useRef(0);

  const onStepPadRef = useRef(onStepPad);
  onStepPadRef.current = onStepPad;

  const isLong = side === 'long';
  const mainColor = isLong ? '#16a34a' : '#dc2626';
  const glowColor = isLong ? '#4ade80' : '#f87171';
  const padRadius = isLong ? PREDICTION_PADS.long.radius : PREDICTION_PADS.short.radius;

  const signTexture = useMemo(
    () =>
      createPadSignTexture(
        isLong ? 'LONG ▲' : 'SHORT ▼',
        'STEP TO PREDICT',
        isLong ? 'rgba(20, 83, 45, 0.94)' : 'rgba(127, 29, 29, 0.94)',
        isLong ? '#4ade80' : '#f87171',
      ),
    [isLong],
  );

  useEffect(() => {
    return () => {
      signTexture.dispose();
    };
  }, [signTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const t = state.clock.elapsedTime;

    const lp = localPoseRef.current;
    const dx = lp.x - position[0];
    const dz = lp.z - position[2];
    const isInside = dx * dx + dz * dz <= padRadius * padRadius && lp.y < 0.85;

    const mg = minigameRef.current;
    const isActiveSide = mg.activeBet?.side === side;
    const isBusted = mg.balance <= 0 && mg.activeBet === null;

    if (isInside && !wasInsideRef.current && !spectator) {
      if (mg.activeBet === null && mg.balance > 0 && now - lastTriggerAtRef.current > 800) {
        lastTriggerAtRef.current = now;
        onStepPadRef.current(side);
      }
    }
    wasInsideRef.current = isInside;

    const targetPress = isInside || isActiveSide ? 1 : 0;
    pressRef.current += (targetPress - pressRef.current) * Math.min(1, dt * 14);

    if (buttonGroupRef.current) {
      buttonGroupRef.current.position.y = 0.14 - pressRef.current * 0.09;
    }

    if (buttonMatRef.current) {
      if (isBusted) {
        buttonMatRef.current.emissiveIntensity = 0.12;
      } else if (isActiveSide) {
        buttonMatRef.current.emissiveIntensity = 0.75 + Math.sin(t * 7) * 0.25;
      } else if (isInside) {
        buttonMatRef.current.emissiveIntensity = 0.7;
      } else {
        buttonMatRef.current.emissiveIntensity = 0.35 + Math.sin(t * 2.4 + (isLong ? 0 : 1.5)) * 0.12;
      }
    }

    if (ringMatRef.current) {
      ringMatRef.current.emissiveIntensity = isActiveSide
        ? 0.9 + Math.sin(t * 8) * 0.3
        : isBusted
          ? 0.08
          : 0.38;
    }

    if (signRef.current) {
      signRef.current.position.y = 1.48 + Math.sin(t * 2.1 + (isLong ? 0 : 1.2)) * 0.06;
    }
  });

  return (
    <group position={position}>
      {/* Base rim */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[padRadius + 0.16, padRadius + 0.24, 0.1, 24]} />
        <meshStandardMaterial color={PALETTE.darkCocoa} roughness={0.65} />
      </mesh>

      {/* Glowing outer ring */}
      <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[padRadius - 0.02, padRadius + 0.1, 32]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={0.4}
          roughness={0.3}
        />
      </mesh>

      {/* Big pressable Red / Green button */}
      <group ref={buttonGroupRef} position={[0, 0.14, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[padRadius - 0.1, padRadius - 0.04, 0.18, 24]} />
          <meshStandardMaterial
            ref={buttonMatRef}
            color={mainColor}
            emissive={glowColor}
            emissiveIntensity={0.38}
            roughness={0.28}
            metalness={0.12}
          />
        </mesh>
        {/* Glossy top cap */}
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[padRadius * 0.7, padRadius * 0.85, 0.03, 24]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={0.25}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Floating 3D Sign facing toward plaza / camera */}
      <mesh ref={signRef} position={[0, 1.48, 0]}>
        <planeGeometry args={[1.95, 0.74]} />
        <meshBasicMaterial map={signTexture} transparent side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
