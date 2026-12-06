import { useFrame } from '@react-three/fiber';
import { GLOBE_RADIUS, type Vec3 } from '@snowglobe/shared';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { IncomingSnowball, RemotePlayerData } from '../hooks/useMultiplayer';
import type { LocalPlayerPose } from './FirstPersonController';
import { playSnowballHit, playSnowballThrow } from './footsteps';
import type { BirdLiveState } from './MinigameProps';
import { createSnowflakeTexture } from './palette';
import type { NpcSnowballThrow, SnowmanNpcState } from './PlazaDetails';
import { PLAYER_EYE_HEIGHT } from './plazaLayout';

const MAX_SNOWBALLS = 32;
const MAX_SPLASH_PARTICLES = 96;
const THROW_SPEED = 16.5;
const THROW_ARC_BOOST = 3.0;
const GRAVITY = -13.5;

interface ActiveSnowball {
  active: boolean;
  isLocal: boolean;
  throwerSnowmanIdx: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  bornAt: number;
}

interface SplashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export function Snowballs({
  localPoseRef,
  remotePlayersRef,
  incomingSnowballsRef,
  npcSnowballsRef,
  snowmanStatesRef,
  snowmanHitMapRef,
  throwTriggerRef,
  birdsRef,
  onSnowballThrown,
  onHitScored,
  onBirdHit,
}: {
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
  incomingSnowballsRef: MutableRefObject<IncomingSnowball[]>;
  npcSnowballsRef: MutableRefObject<NpcSnowballThrow[]>;
  snowmanStatesRef: MutableRefObject<SnowmanNpcState[]>;
  snowmanHitMapRef: MutableRefObject<Record<number, number>>;
  throwTriggerRef: MutableRefObject<number>;
  birdsRef?: MutableRefObject<BirdLiveState[]>;
  onSnowballThrown: (origin: Vec3, direction: Vec3) => void;
  onHitScored: () => void;
  onBirdHit?: () => void;
}) {
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const splashPointsRef = useRef<THREE.Points>(null);
  const lastTriggerRef = useRef(throwTriggerRef.current);

  const onSnowballThrownRef = useRef(onSnowballThrown);
  onSnowballThrownRef.current = onSnowballThrown;
  const onHitScoredRef = useRef(onHitScored);
  onHitScoredRef.current = onHitScored;
  const onBirdHitRef = useRef(onBirdHit);
  onBirdHitRef.current = onBirdHit;

  const snowballsRef = useRef<ActiveSnowball[]>(
    Array.from({ length: MAX_SNOWBALLS }, () => ({
      active: false,
      isLocal: false,
      throwerSnowmanIdx: -1,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      bornAt: 0,
    })),
  );

  const splashPoolRef = useRef<SplashParticle[]>(
    Array.from({ length: MAX_SPLASH_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
    })),
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const spriteTex = useMemo(() => createSnowflakeTexture(), []);
  const splashGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(MAX_SPLASH_PARTICLES * 3);
    positions.fill(-50);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const activeBallsCountRef = useRef(0);
  const activeSplashCountRef = useRef(0);

  useEffect(() => {
    const mesh = instancedRef.current;
    if (mesh) {
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      for (let i = 0; i < MAX_SNOWBALLS; i++) {
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = false;
    }
    if (splashPointsRef.current) {
      splashPointsRef.current.visible = false;
    }
    return () => {
      spriteTex.dispose();
      splashGeo.dispose();
    };
  }, [spriteTex, splashGeo, dummy]);

  const spawnSplash = (x: number, y: number, z: number) => {
    const pool = splashPoolRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < 14; i++) {
      const p = pool[i]!;
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = Math.max(0.15, y);
        p.z = z;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.4 + Math.random() * 2.8;
        p.vx = Math.cos(a) * sp;
        p.vy = 1.6 + Math.random() * 2.4;
        p.vz = Math.sin(a) * sp;
        p.life = 0.55;
        spawned++;
        activeSplashCountRef.current++;
      }
    }
  };

  const spawnBall = (
    origin: Vec3,
    direction: Vec3,
    isLocal: boolean,
    throwerSnowmanIdx = -1,
  ) => {
    const pool = snowballsRef.current;
    let slot = pool.find((b) => !b.active);
    if (!slot) {
      // Recycle oldest snowball
      slot = pool.reduce((oldest, b) => (b.bornAt < oldest.bornAt ? b : oldest), pool[0]!);
    } else {
      activeBallsCountRef.current++;
    }
    slot.active = true;
    slot.isLocal = isLocal;
    slot.throwerSnowmanIdx = throwerSnowmanIdx;
    slot.x = origin.x;
    slot.y = origin.y;
    slot.z = origin.z;
    slot.vx = direction.x * THROW_SPEED;
    slot.vy = direction.y * THROW_SPEED + THROW_ARC_BOOST;
    slot.vz = direction.z * THROW_SPEED;
    slot.bornAt = performance.now();
  };

  useFrame((_, delta) => {
    const hasNewLocalThrow = throwTriggerRef.current > lastTriggerRef.current;
    const incoming = incomingSnowballsRef.current;
    const hasIncoming = incoming.length > 0;
    const npcThrows = npcSnowballsRef.current;
    const hasNpcThrows = npcThrows.length > 0;

    // Fast idle path: zero loops & zero GPU buffer uploads when no snowballs/splashes are active!
    if (
      !hasNewLocalThrow &&
      !hasIncoming &&
      !hasNpcThrows &&
      activeBallsCountRef.current === 0 &&
      activeSplashCountRef.current === 0
    ) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    const now = Date.now();

    // 1. Handle local throw trigger
    if (hasNewLocalThrow) {
      lastTriggerRef.current = throwTriggerRef.current;
      const { x, y, z, yaw, pitch } = localPoseRef.current;
      const cp = Math.cos(pitch);
      const dir: Vec3 = {
        x: -Math.sin(yaw) * cp,
        y: Math.sin(pitch),
        z: -Math.cos(yaw) * cp,
      };
      const origin: Vec3 = {
        x: x + dir.x * 0.75,
        y: y + PLAYER_EYE_HEIGHT - 0.18 + dir.y * 0.5,
        z: z + dir.z * 0.75,
      };
      spawnBall(origin, dir, true);
      playSnowballThrow();
      onSnowballThrownRef.current(origin, dir);
    }

    // 2. Drain incoming network snowballs & NPC snowman throws
    if (hasIncoming) {
      for (const item of incoming) {
        spawnBall(item.origin, item.direction, false, -1);
      }
      incoming.length = 0;
    }
    if (hasNpcThrows) {
      for (const item of npcThrows) {
        spawnBall(item.origin, item.direction, false, item.throwerSnowmanIdx);
      }
      npcThrows.length = 0;
    }

    // 3. Step snowballs & collisions (only when balls are active)
    const mesh = instancedRef.current;
    if (activeBallsCountRef.current > 0) {
      const pool = snowballsRef.current;
      let remainingBalls = 0;
      for (let i = 0; i < MAX_SNOWBALLS; i++) {
        const sb = pool[i]!;
        if (!sb.active) continue;

        sb.vy += GRAVITY * dt;
        sb.x += sb.vx * dt;
        sb.y += sb.vy * dt;
        sb.z += sb.vz * dt;

        let hit = false;

        // Check 5 Roaming NPC Snowmen targets (live dynamic positions!)
        const snowmen = snowmanStatesRef.current;
        for (let sIdx = 0; sIdx < snowmen.length; sIdx++) {
          if (sIdx === sb.throwerSnowmanIdx) continue;
          const sm = snowmen[sIdx]!;
          const dx = sb.x - sm.x;
          const dy = sb.y - 1.0;
          const dz = sb.z - sm.z;
          if (dx * dx + dy * dy + dz * dz < 0.85 * 0.85) {
            snowmanHitMapRef.current[sIdx] = now + 480;
            spawnSplash(sb.x, sb.y, sb.z);
            if (sb.isLocal) {
              playSnowballHit(true);
              onHitScoredRef.current();
            } else {
              playSnowballHit(false);
            }
            hit = true;
            break;
          }
        }

        // Check Flying Sky Birds
        if (!hit && birdsRef?.current) {
          const birds = birdsRef.current;
          for (let bIdx = 0; bIdx < birds.length; bIdx++) {
            const bird = birds[bIdx]!;
            if (bird.state !== 'flying') continue;
            const dx = sb.x - bird.x;
            const dy = sb.y - bird.y;
            const dz = sb.z - bird.z;
            if (dx * dx + dy * dy + dz * dz < 0.85 * 0.85) {
              bird.state = 'falling';
              bird.vy = -1.2;
              bird.hitAtMs = now;
              bird.respawnAtMs = now + 9000;
              spawnSplash(sb.x, sb.y, sb.z);
              if (sb.isLocal) {
                playSnowballHit(true);
                onBirdHitRef.current?.();
              }
              hit = true;
              break;
            }
          }
        }

        // Check NPC snowball hitting Local Player
        if (!hit && sb.throwerSnowmanIdx >= 0) {
          const lp = localPoseRef.current;
          const dx = sb.x - lp.x;
          const dz = sb.z - lp.z;
          if (
            dx * dx + dz * dz < 0.65 * 0.65 &&
            sb.y >= lp.y &&
            sb.y <= lp.y + 1.85
          ) {
            spawnSplash(sb.x, sb.y, sb.z);
            playSnowballHit(false);
            hit = true;
          }
        }

        // Check Remote Avatars
        if (!hit) {
          for (const peer of remotePlayersRef.current.values()) {
            const dx = sb.x - peer.currentPos.x;
            const dz = sb.z - peer.currentPos.z;
            if (
              dx * dx + dz * dz < 0.72 * 0.72 &&
              sb.y >= peer.currentPos.y &&
              sb.y <= peer.currentPos.y + 1.95
            ) {
              peer.hitUntilMs = now + 2000;
              spawnSplash(sb.x, sb.y, sb.z);
              playSnowballHit(false);
              if (sb.isLocal) {
                onHitScoredRef.current();
              }
              hit = true;
              break;
            }
          }
        }

        // Check ground & dome glass boundary
        if (!hit) {
          const radial = Math.hypot(sb.x, sb.z);
          if (sb.y <= 0.14 || radial >= GLOBE_RADIUS - 0.65 || performance.now() - sb.bornAt > 4000) {
            spawnSplash(sb.x, Math.max(0.18, sb.y), sb.z);
            if (sb.isLocal) {
              playSnowballHit(false);
            }
            hit = true;
          }
        }

        if (hit) {
          sb.active = false;
          if (mesh) {
            dummy.position.set(0, -50, 0);
            dummy.scale.setScalar(0.001);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          }
        } else {
          remainingBalls++;
          if (mesh) {
            dummy.position.set(sb.x, sb.y, sb.z);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          }
        }
      }

      activeBallsCountRef.current = remainingBalls;
      if (mesh) {
        mesh.visible = remainingBalls > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 4. Step snow splash burst particles (only when splashes are active)
    const splashPts = splashPointsRef.current;
    if (activeSplashCountRef.current > 0) {
      const splashAttr = splashGeo.getAttribute('position') as THREE.BufferAttribute;
      const splashArr = splashAttr.array as Float32Array;
      const splashPool = splashPoolRef.current;
      let remainingSplash = 0;

      for (let i = 0; i < MAX_SPLASH_PARTICLES; i++) {
        const p = splashPool[i]!;
        if (!p.active) continue;

        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          splashArr[i * 3] = 0;
          splashArr[i * 3 + 1] = -50;
          splashArr[i * 3 + 2] = 0;
          continue;
        }

        remainingSplash++;
        p.vy += GRAVITY * 0.6 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.08, p.y + p.vy * dt);
        p.z += p.vz * dt;

        splashArr[i * 3] = p.x;
        splashArr[i * 3 + 1] = p.y;
        splashArr[i * 3 + 2] = p.z;
      }

      activeSplashCountRef.current = remainingSplash;
      if (splashPts) splashPts.visible = remainingSplash > 0;
      splashAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh
        ref={instancedRef}
        args={[undefined, undefined, MAX_SNOWBALLS]}
        castShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[0.15, 10, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.45} />
      </instancedMesh>

      <points ref={splashPointsRef} geometry={splashGeo} frustumCulled={false}>
        <pointsMaterial
          map={spriteTex}
          color="#ffffff"
          size={0.28}
          transparent
          opacity={0.92}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
