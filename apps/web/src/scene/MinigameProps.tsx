import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { MinigameLiveRefState, PredictionSide } from '../hooks/useMinigames';
import type { LocalPlayerPose } from './FirstPersonController';
import { PALETTE, createCandyStripeTexture } from './palette';
import { PREDICTION_PADS, TARGET_STAND } from './plazaLayout';

export interface TargetLiveState {
  x: number;
  y: number;
  z: number;
  hitUntilMs: number;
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

function createBullseyeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 128;
    const cy = 128;
    const rings: Array<[number, string]> = [
      [122, '#FFF7E8'],
      [96, '#D62828'],
      [68, '#FFF7E8'],
      [42, '#D62828'],
      [20, '#F5B82E'],
    ];
    for (const [radius, color] of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

function SnowballTargetStand({
  targetPosRef,
}: {
  targetPosRef: MutableRefObject<TargetLiveState | null>;
}) {
  const swingGroupRef = useRef<THREE.Group>(null);
  const discMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const worldVec = useMemo(() => new THREE.Vector3(), []);

  const stripeTex = useMemo(() => createCandyStripeTexture(), []);
  const bullseyeTex = useMemo(() => createBullseyeTexture(), []);
  const headerTex = useMemo(
    () =>
      createPadSignTexture(
        'TARGET +25',
        'THROW SNOWBALLS',
        'rgba(59, 30, 16, 0.94)',
        '#F5B82E',
      ),
    [],
  );

  useEffect(() => {
    return () => {
      stripeTex.dispose();
      bullseyeTex.dispose();
      headerTex.dispose();
      targetPosRef.current = null;
    };
  }, [bullseyeTex, headerTex, stripeTex, targetPosRef]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const now = Date.now();
    const group = swingGroupRef.current;
    if (!group) return;

    // Gentle side-to-side target oscillation
    group.position.x = Math.sin(t * 1.65) * 0.52;
    const hitActive =
      targetPosRef.current !== null && targetPosRef.current.hitUntilMs > now;
    group.rotation.x = hitActive ? Math.sin(t * 36) * 0.25 : Math.sin(t * 2.2) * 0.05;

    if (discMatRef.current) {
      discMatRef.current.emissiveIntensity = hitActive ? 0.85 : 0.15;
    }

    group.getWorldPosition(worldVec);
    targetPosRef.current = {
      x: worldVec.x,
      y: worldVec.y,
      z: worldVec.z,
      hitUntilMs: targetPosRef.current?.hitUntilMs ?? 0,
    };
  });

  return (
    <group position={[TARGET_STAND.x, 0, TARGET_STAND.z]} rotation={[0, TARGET_STAND.rotY, 0]}>
      {/* Base */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[2.1, 0.14, 0.65]} />
        <meshStandardMaterial color={PALETTE.darkCocoa} roughness={0.75} />
      </mesh>

      {/* Left & Right Candy-Cane Posts */}
      <mesh position={[-0.88, 1.25, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.09, 2.4, 12]} />
        <meshStandardMaterial map={stripeTex} roughness={0.45} />
      </mesh>
      <mesh position={[0.88, 1.25, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.09, 2.4, 12]} />
        <meshStandardMaterial map={stripeTex} roughness={0.45} />
      </mesh>

      {/* Top Crossbar */}
      <mesh position={[0, 2.42, 0]} castShadow>
        <boxGeometry args={[2.0, 0.16, 0.2]} />
        <meshStandardMaterial color={PALETTE.gingerbread} roughness={0.7} />
      </mesh>

      {/* Header Sign */}
      <mesh position={[0, 2.95, 0]}>
        <planeGeometry args={[1.75, 0.65]} />
        <meshBasicMaterial map={headerTex} transparent side={THREE.DoubleSide} />
      </mesh>

      {/* Swinging Bullseye Target */}
      <group ref={swingGroupRef} position={[0, 1.55, 0]}>
        {/* Hanging rod */}
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.85, 8]} />
          <meshStandardMaterial color={PALETTE.gold} metalness={0.5} roughness={0.3} />
        </mesh>
        {/* Target disc */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.46, 0.46, 0.09, 24]} />
          <meshStandardMaterial
            ref={discMatRef}
            map={bullseyeTex}
            emissive="#fbbf24"
            emissiveIntensity={0.15}
            roughness={0.35}
          />
        </mesh>
      </group>
    </group>
  );
}

export function MinigameProps({
  localPoseRef,
  minigameRef,
  targetPosRef,
  spectator,
  onStepPad,
}: {
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  minigameRef: MutableRefObject<MinigameLiveRefState>;
  targetPosRef: MutableRefObject<TargetLiveState | null>;
  spectator: boolean;
  onStepPad: (side: PredictionSide) => void;
}) {
  return (
    <group>
      <PredictionPad
        side="long"
        position={[PREDICTION_PADS.long.x, 0, PREDICTION_PADS.long.z]}
        localPoseRef={localPoseRef}
        minigameRef={minigameRef}
        spectator={spectator}
        onStepPad={onStepPad}
      />
      <PredictionPad
        side="short"
        position={[PREDICTION_PADS.short.x, 0, PREDICTION_PADS.short.z]}
        localPoseRef={localPoseRef}
        minigameRef={minigameRef}
        spectator={spectator}
        onStepPad={onStepPad}
      />
      <SnowballTargetStand targetPosRef={targetPosRef} />
    </group>
  );
}
