import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Vec3 } from '@snowglobe/shared';
import { type MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { RemotePlayerData } from '../hooks/useMultiplayer';
import type { LocalPlayerPose } from './FirstPersonController';
import { InstancedGLTFGroup, MergedGLTFModel } from './glbOptimize';
import { PALETTE, createCandyStripeTexture } from './palette';
import {
  BENCHES,
  CANDY_CLUSTERS,
  FENCE_ENTRANCE_HALF_WIDTH,
  FENCE_RADIUS,
  GIANT_CANDY_CANES,
  HOLLY_BUSHES,
  LAMP_POSITIONS,
  MINI_PINES,
  SNOW_LANTERNS,
  SNOWMEN,
  type SnowmanHat,
  WELCOME_ARCH,
  resolvePlayerCollision,
} from './plazaLayout';
import { type SceneTextures, cloneTexture, getSceneTextures } from './textures';

export interface SnowmanNpcState {
  x: number;
  z: number;
  rotY: number;
  targetX: number;
  targetZ: number;
  pauseUntilMs: number;
  nextThrowMs: number;
  aimUntilMs: number;
  aimTarget: { x: number; y: number; z: number } | null;
  throwAnimUntilMs: number;
  speed: number;
}

export interface NpcSnowballThrow {
  origin: Vec3;
  direction: Vec3;
  throwerSnowmanIdx: number;
}

export function createInitialSnowmanStates(): SnowmanNpcState[] {
  const now = Date.now();
  return SNOWMEN.map((s, i) => ({
    x: s.pos[0],
    z: s.pos[2],
    rotY: s.rotY,
    targetX: s.pos[0],
    targetZ: s.pos[2],
    pauseUntilMs: now + 600 + i * 500,
    nextThrowMs: now + 3200 + i * 1600 + Math.random() * 2000,
    aimUntilMs: 0,
    aimTarget: null,
    throwAnimUntilMs: 0,
    speed: 1.45 + (i % 3) * 0.18,
  }));
}

function createCandyCaneGeometry(
  height: number,
  hookRadius: number,
  tubeRadius: number,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, height * 0.65, 0),
    new THREE.Vector3(0, height, 0),
    new THREE.Vector3(hookRadius * 0.5, height + hookRadius * 0.85, 0),
    new THREE.Vector3(hookRadius * 1.4, height + hookRadius * 0.72, 0),
    new THREE.Vector3(hookRadius * 1.65, height + hookRadius * 0.1, 0),
  ]);
  return new THREE.TubeGeometry(curve, 18, tubeRadius, 8, false);
}

function createArchGarlandGeometry(halfWidth: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfWidth, 3.55, 0),
    new THREE.Vector3(-halfWidth * 0.6, 4.45, 0),
    new THREE.Vector3(0, 4.92, 0),
    new THREE.Vector3(halfWidth * 0.6, 4.45, 0),
    new THREE.Vector3(halfWidth, 3.55, 0),
  ]);
  return new THREE.TubeGeometry(curve, 22, 0.22, 8, false);
}

function createArchStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  const outer = 0.56;
  const inner = 0.25;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function SouthWelcomeArch({
  candyTexture,
  archPineMap,
  archPineBump,
  texLib,
}: {
  candyTexture: THREE.CanvasTexture;
  archPineMap: THREE.CanvasTexture;
  archPineBump: THREE.CanvasTexture;
  texLib: SceneTextures;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const baublesRef = useRef<THREE.InstancedMesh>(null);
  const garlandGeo = useMemo(
    () => createArchGarlandGeometry(WELCOME_ARCH.pillarOffsetX),
    [],
  );
  const starGeo = useMemo(() => createArchStarGeometry(), []);

  useEffect(() => {
    return () => {
      garlandGeo.dispose();
      starGeo.dispose();
    };
  }, [garlandGeo, starGeo]);

  const baubles = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; color: THREE.Color }> = [];
    const half = WELCOME_ARCH.pillarOffsetX;
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = -half * 0.85 + t * half * 1.7;
      const y = 3.9 + Math.sin(t * Math.PI) * 0.92;
      items.push({
        pos: [x, y - 0.18, 0.2],
        color: new THREE.Color(i % 2 === 0 ? PALETTE.cherryRed : PALETTE.gold),
      });
    }
    return items;
  }, []);

  useEffect(() => {
    const mesh = baublesRef.current;
    if (mesh) {
      const dummy = new THREE.Object3D();
      baubles.forEach((b, idx) => {
        dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, b.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    const g = groupRef.current;
    if (g) {
      g.traverse((obj) => {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      });
    }
  }, [baubles]);

  return (
    <group ref={groupRef} position={[0, 0, WELCOME_ARCH.z]}>
      {/* Twin tall peppermint pillars */}
      {[-WELCOME_ARCH.pillarOffsetX, WELCOME_ARCH.pillarOffsetX].map((xPos, idx) => (
        <group key={idx} position={[xPos, 0, 0]}>
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <cylinderGeometry args={[0.38, 0.48, 0.28, 12]} />
            <meshStandardMaterial
              color="#ffffff"
              map={texLib.snow.map}
              bumpMap={texLib.snow.bumpMap}
              bumpScale={0.07}
              roughness={0.85}
            />
          </mesh>
          <mesh position={[0, 1.85, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 3.55, 12]} />
            <meshStandardMaterial map={candyTexture} roughness={0.28} />
          </mesh>
          <mesh position={[0, 3.72, 0]}>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.6} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Curved festive pine garland arch overhead */}
      <mesh geometry={garlandGeo} castShadow>
        <meshStandardMaterial
          color="#ffffff"
          map={archPineMap}
          bumpMap={archPineBump}
          bumpScale={0.08}
          roughness={0.68}
        />
      </mesh>

      {/* Instanced glossy red & gold baubles along arch (9 -> 1 draw call) */}
      <instancedMesh ref={baublesRef} args={[undefined, undefined, baubles.length]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial metalness={0.4} roughness={0.22} />
      </instancedMesh>

      {/* Central glowing 3D golden star crest perched cleanly atop the arch */}
      <mesh geometry={starGeo} position={[0, 5.48, 0]}>
        <meshStandardMaterial
          color={PALETTE.gold}
          emissive="#ffbe33"
          emissiveIntensity={0.85}
          metalness={0.45}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}

function BiscuitPerimeterFence({ texLib }: { texLib: SceneTextures }) {
  const postsRef = useRef<THREE.InstancedMesh>(null);
  const capsRef = useRef<THREE.InstancedMesh>(null);
  const finialsRef = useRef<THREE.InstancedMesh>(null);
  const railsRef = useRef<THREE.InstancedMesh>(null);
  const railSnowRef = useRef<THREE.InstancedMesh>(null);

  const { posts, railSpans } = useMemo(() => {
    const postList: Array<{ x: number; z: number; rotY: number; idx: number }> = [];
    const total = 44;
    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2;
      const x = Math.cos(angle) * FENCE_RADIUS;
      const z = Math.sin(angle) * FENCE_RADIUS;
      if (z > 0 && Math.abs(x) < FENCE_ENTRANCE_HALF_WIDTH) {
        continue;
      }
      postList.push({ x, z, rotY: -angle + Math.PI / 2, idx: i });
    }

    // Build continuous horizontal rail spans between adjacent posts (never bridging the entrance gap)
    const spans: Array<{ mx: number; mz: number; len: number; rotY: number }> = [];
    for (let i = 0; i < postList.length; i++) {
      const a = postList[i]!;
      const b = postList[(i + 1) % postList.length]!;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      if (dist > 3.6) continue; // Skip the South entrance opening
      spans.push({
        mx: (a.x + b.x) * 0.5,
        mz: (a.z + b.z) * 0.5,
        len: dist + 0.08,
        rotY: -Math.atan2(b.z - a.z, b.x - a.x),
      });
    }
    return { posts: postList, railSpans: spans };
  }, []);

  useEffect(() => {
    const postMesh = postsRef.current;
    const capMesh = capsRef.current;
    const finialMesh = finialsRef.current;
    const railMesh = railsRef.current;
    const snowMesh = railSnowRef.current;
    if (!postMesh || !capMesh || !finialMesh || !railMesh || !snowMesh) return;

    const dummy = new THREE.Object3D();

    posts.forEach((p, idx) => {
      // Main Alpine timber post
      dummy.position.set(p.x, 0.48, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(idx, dummy.matrix);

      // Post cap with snow cushion
      dummy.position.set(p.x, 0.97, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      capMesh.setMatrixAt(idx, dummy.matrix);

      // Brushed-gold finial bead crowning the cap
      dummy.position.set(p.x, 1.07, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      finialMesh.setMatrixAt(idx, dummy.matrix);
    });

    railSpans.forEach((s, idx) => {
      // Top wooden rail (y = 0.74)
      dummy.position.set(s.mx, 0.74, s.mz);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(s.len, 1, 1);
      dummy.updateMatrix();
      railMesh.setMatrixAt(idx * 2, dummy.matrix);

      // Lower wooden rail (y = 0.36)
      dummy.position.set(s.mx, 0.36, s.mz);
      dummy.updateMatrix();
      railMesh.setMatrixAt(idx * 2 + 1, dummy.matrix);

      // Soft snow strip resting on top rail
      dummy.position.set(s.mx, 0.81, s.mz);
      dummy.scale.set(s.len * 0.94, 1, 1);
      dummy.updateMatrix();
      snowMesh.setMatrixAt(idx, dummy.matrix);
    });

    for (const m of [postMesh, capMesh, finialMesh, railMesh, snowMesh]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
      m.updateMatrix();
      m.matrixAutoUpdate = false;
    }
  }, [posts, railSpans]);

  return (
    <group>
      {/* Sturdy Alpine dark-timber fence posts */}
      <instancedMesh
        ref={postsRef}
        args={[undefined, undefined, posts.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.2, 0.96, 0.2]} />
        <meshStandardMaterial
          color="#5c3a22"
          bumpMap={texLib.biscuit.bumpMap}
          bumpScale={0.04}
          roughness={0.72}
        />
      </instancedMesh>

      {/* Post cap ledges */}
      <instancedMesh ref={capsRef} args={[undefined, undefined, posts.length]} receiveShadow>
        <boxGeometry args={[0.26, 0.08, 0.26]} />
        <meshStandardMaterial color="#3d2415" roughness={0.65} />
      </instancedMesh>

      {/* Warm gold finial beads */}
      <instancedMesh ref={finialsRef} args={[undefined, undefined, posts.length]}>
        <sphereGeometry args={[0.065, 8, 6]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.55} roughness={0.28} />
      </instancedMesh>

      {/* Double horizontal Alpine timber rails connecting every post */}
      <instancedMesh
        ref={railsRef}
        args={[undefined, undefined, railSpans.length * 2]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 0.11, 0.08]} />
        <meshStandardMaterial color="#6e472b" roughness={0.7} />
      </instancedMesh>

      {/* Snow strips resting cleanly along the top rails */}
      <instancedMesh ref={railSnowRef} args={[undefined, undefined, railSpans.length]} receiveShadow>
        <boxGeometry args={[1, 0.055, 0.1]} />
        <meshStandardMaterial color="#f5f9ff" roughness={0.68} />
      </instancedMesh>
    </group>
  );
}

const SNOWMAN_MODELS: Record<SnowmanHat, string> = {
  santa: '/models/snowman_santa.glb',
  tophat: '/models/snowman_tophat.glb',
  beanie: '/models/snowman_beanie.glb',
};

const BENCH_SHADOW_NAMES = ['b_seat', 'b_back'] as const;
const LAMP_SHADOW_NAMES = ['lp_pole'] as const;
const PINE_SHADOW_NAMES = ['mp_tier_'] as const;

useGLTF.preload(SNOWMAN_MODELS.santa);
useGLTF.preload(SNOWMAN_MODELS.tophat);
useGLTF.preload(SNOWMAN_MODELS.beanie);
useGLTF.preload('/models/bench.glb');
useGLTF.preload('/models/lamppost.glb');
useGLTF.preload('/models/mini_pine.glb');
useGLTF.preload('/models/holly_bush.glb');
useGLTF.preload('/models/candy_cluster.glb');
useGLTF.preload('/models/snow_lantern.glb');

function pickDistributedWaypoint(
  selfIdx: number,
  states: SnowmanNpcState[],
): { x: number; z: number } {
  let bestX = 0;
  let bestZ = 0;
  let bestScore = -Infinity;

  // Sample 8 candidate walkable points and favor ones well-spaced from all other snowmen
  for (let attempt = 0; attempt < 8; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.8 + Math.sqrt(Math.random()) * 14.2;
    const rawX = Math.cos(angle) * radius;
    const rawZ = Math.sin(angle) * radius;
    const resolved = resolvePlayerCollision(rawX, rawZ, 0.85);

    let minOtherDist = 24;
    for (let j = 0; j < states.length; j++) {
      if (j === selfIdx) continue;
      const o = states[j]!;
      const d = Math.hypot(resolved.x - o.x, resolved.z - o.z);
      const dt = Math.hypot(resolved.x - o.targetX, resolved.z - o.targetZ);
      minOtherDist = Math.min(minOtherDist, d, dt);
    }

    const selfDist = Math.hypot(resolved.x - states[selfIdx]!.x, resolved.z - states[selfIdx]!.z);
    const walkBonus = selfDist > 3.5 && selfDist < 15.0 ? 2.0 : 0.0;
    const score = minOtherDist + walkBonus + Math.random() * 2.2;
    if (score > bestScore) {
      bestScore = score;
      bestX = resolved.x;
      bestZ = resolved.z;
    }
  }
  return { x: bestX, z: bestZ };
}

function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function ToySnowman({
  index,
  hat,
  phase = 0,
  hitMapRef,
  snowmanStatesRef,
  npcSnowballsRef,
  localPoseRef,
  remotePlayersRef,
}: {
  index: number;
  hat: SnowmanHat;
  phase?: number;
  hitMapRef: MutableRefObject<Record<number, number>>;
  snowmanStatesRef: MutableRefObject<SnowmanNpcState[]>;
  npcSnowballsRef: MutableRefObject<NpcSnowballThrow[]>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const g = groupRef.current;
    const body = bodyRef.current;
    const states = snowmanStatesRef.current;
    const me = states[index];
    if (!g || !body || !me) return;

    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const t = state.clock.elapsedTime;
    const hitUntil = hitMapRef.current[index] ?? 0;

    // 1. Cute, gentle startled hop + soft nod when hit (no crazy spin!)
    if (now < hitUntil) {
      const p = 1 - (hitUntil - now) / 480; // 0 -> 1
      const arc = Math.sin(p * Math.PI);
      g.position.set(me.x, 0, me.z);
      body.position.set(0, arc * 0.16, 0);
      body.scale.set(1 + arc * 0.06, 1 - arc * 0.07, 1 + arc * 0.06);
      body.rotation.set(-arc * 0.15, me.rotY, Math.sin(p * Math.PI * 2) * 0.08);
      return;
    }

    // 2. Smooth 2-stage aim -> throw sequence (never snaps!)
    if (me.aimTarget) {
      const tgt = me.aimTarget;
      const dx = tgt.x - me.x;
      const dz = tgt.z - me.z;
      const desiredYaw = Math.atan2(dx, dz);
      me.rotY += normalizeAngleDelta(desiredYaw - me.rotY) * Math.min(1, dt * 6.0);

      if (now >= me.aimUntilMs) {
        const horiz = Math.hypot(dx, dz);
        const spreadX = (Math.random() - 0.5) * 0.09;
        const spreadY = (Math.random() - 0.5) * 0.05;
        const lift = Math.min(0.3, horiz * 0.021) + (tgt.y - 1.15) / Math.max(horiz, 2.0);
        const dirVec = new THREE.Vector3(
          dx / Math.max(horiz, 0.01) + spreadX,
          lift + spreadY,
          dz / Math.max(horiz, 0.01) - spreadX,
        ).normalize();

        npcSnowballsRef.current.push({
          origin: {
            x: me.x + dirVec.x * 0.85,
            y: 1.18,
            z: me.z + dirVec.z * 0.85,
          },
          direction: { x: dirVec.x, y: dirVec.y, z: dirVec.z },
          throwerSnowmanIdx: index,
        });

        me.aimTarget = null;
        me.throwAnimUntilMs = now + 380;
        me.pauseUntilMs = now + 650;
        me.nextThrowMs = now + 4500 + Math.random() * 4500;
      }

      // Gentle wind-up lean while smoothly turning toward target
      const aimProg = Math.max(0, 1 - (me.aimUntilMs - now) / 560);
      g.position.set(me.x, 0, me.z);
      body.position.set(0, 0, 0);
      body.scale.set(1, 1, 1);
      body.rotation.set(-aimProg * 0.14, me.rotY, Math.sin(t * 2.2 + phase) * 0.03);
      return;
    }

    // Decide to start aiming at a nearby target
    if (now >= me.nextThrowMs) {
      const targets: Array<{ x: number; y: number; z: number }> = [];

      for (let j = 0; j < states.length; j++) {
        if (j === index) continue;
        const o = states[j]!;
        const d = Math.hypot(o.x - me.x, o.z - me.z);
        if (d >= 3.4 && d <= 16.0) {
          targets.push({ x: o.x, y: 1.05, z: o.z });
        }
      }

      const lp = localPoseRef.current;
      const dLocal = Math.hypot(lp.x - me.x, lp.z - me.z);
      if (dLocal >= 3.2 && dLocal <= 16.0) {
        targets.push({ x: lp.x, y: lp.y + 1.15, z: lp.z });
      }

      for (const peer of remotePlayersRef.current.values()) {
        const dPeer = Math.hypot(peer.currentPos.x - me.x, peer.currentPos.z - me.z);
        if (dPeer >= 3.2 && dPeer <= 16.0) {
          targets.push({ x: peer.currentPos.x, y: peer.currentPos.y + 1.15, z: peer.currentPos.z });
        }
      }

      if (targets.length > 0) {
        me.aimTarget = targets[Math.floor(Math.random() * targets.length)]!;
        me.aimUntilMs = now + 560;
      } else {
        me.nextThrowMs = now + 2200 + Math.random() * 1800;
      }
    }

    // 3. Smooth roaming & even-distribution steering
    let isWalking = false;
    if (now >= me.pauseUntilMs) {
      const dx = me.targetX - me.x;
      const dz = me.targetZ - me.z;
      const distToTarget = Math.hypot(dx, dz);

      if (distToTarget < 0.75) {
        const nextWp = pickDistributedWaypoint(index, states);
        me.targetX = nextWp.x;
        me.targetZ = nextWp.z;
        me.pauseUntilMs = now + 900 + Math.random() * 1800;
      } else {
        isWalking = true;
        let vx = dx / distToTarget;
        let vz = dz / distToTarget;

        // Soft pairwise repulsion so the 3 snowmen stay evenly distributed
        for (let j = 0; j < states.length; j++) {
          if (j === index) continue;
          const o = states[j]!;
          const rx = me.x - o.x;
          const rz = me.z - o.z;
          const rd = Math.hypot(rx, rz);
          if (rd > 0.01 && rd < 6.5) {
            const push = ((6.5 - rd) / 6.5) * 0.9;
            vx += (rx / rd) * push;
            vz += (rz / rd) * push;
          }
        }

        const vLen = Math.hypot(vx, vz) || 1;
        vx /= vLen;
        vz /= vLen;

        const nextX = me.x + vx * me.speed * dt;
        const nextZ = me.z + vz * me.speed * dt;
        const resolved = resolvePlayerCollision(nextX, nextZ, 0.7);
        const moved = Math.hypot(resolved.x - me.x, resolved.z - me.z);

        if (moved < me.speed * dt * 0.25) {
          const nextWp = pickDistributedWaypoint(index, states);
          me.targetX = nextWp.x;
          me.targetZ = nextWp.z;
        } else {
          me.x = resolved.x;
          me.z = resolved.z;
          const desiredYaw = Math.atan2(vx, vz);
          me.rotY += normalizeAngleDelta(desiredYaw - me.rotY) * Math.min(1, dt * 4.5);
        }
      }
    }

    // 4. Cute waddle/hop + smooth throw follow-through
    const throwRem = me.throwAnimUntilMs > now ? (me.throwAnimUntilMs - now) / 380 : 0;
    const hop = isWalking ? Math.abs(Math.sin(t * 6.8 + phase)) * 0.11 : 0;
    const waddle = isWalking
      ? Math.sin(t * 6.8 + phase) * 0.09
      : Math.sin(t * 1.8 + phase) * 0.03;
    const throwPitch = throwRem > 0 ? Math.sin(throwRem * Math.PI) * 0.22 : 0;

    g.position.set(me.x, 0, me.z);
    body.position.set(0, hop, 0);
    body.scale.set(1, 1, 1);
    body.rotation.set(throwPitch, me.rotY, waddle);
  });

  const initial = SNOWMEN[index]!;
  return (
    <group ref={groupRef} position={[initial.pos[0], 0, initial.pos[2]]}>
      {/* Smooth 60fps zero-lag contact shadow disc directly under the moving snowman */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.58, 16]} />
        <meshBasicMaterial color="#182a48" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <group ref={bodyRef} rotation={[0, initial.rotY, 0]}>
        <Suspense fallback={null}>
          <MergedGLTFModel path={SNOWMAN_MODELS[hat]} />
        </Suspense>
      </group>
    </group>
  );
}

function GiantCandyCanesInstanced({
  geometry,
  candyTexture,
}: {
  geometry: THREE.TubeGeometry;
  candyTexture: THREE.CanvasTexture;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    GIANT_CANDY_CANES.forEach((cane, idx) => {
      dummy.position.set(cane.pos[0], cane.pos[1], cane.pos[2]);
      dummy.rotation.set(0, cane.rotY, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [geometry]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, GIANT_CANDY_CANES.length]}
      castShadow
    >
      <meshStandardMaterial map={candyTexture} roughness={0.25} />
    </instancedMesh>
  );
}

export function PlazaDetails({
  snowmanHitMapRef,
  snowmanStatesRef,
  npcSnowballsRef,
  localPoseRef,
  remotePlayersRef,
}: {
  snowmanHitMapRef: MutableRefObject<Record<number, number>>;
  snowmanStatesRef: MutableRefObject<SnowmanNpcState[]>;
  npcSnowballsRef: MutableRefObject<NpcSnowballThrow[]>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
}) {
  const texLib = useMemo(() => getSceneTextures(), []);
  // TubeGeometry U runs along length and V around circumference -> (7, 1)
  const tubeCandyTexture = useMemo(() => createCandyStripeTexture(7, 1), []);
  // CylinderGeometry V runs vertically -> (1, 3)
  const pillarCandyTexture = useMemo(() => createCandyStripeTexture(1, 3), []);
  const archPineMap = useMemo(() => cloneTexture(texLib.pineFoliage.map, 6, 1), [texLib]);
  const archPineBump = useMemo(() => cloneTexture(texLib.pineFoliage.bumpMap, 6, 1), [texLib]);
  const giantCaneGeometry = useMemo(() => createCandyCaneGeometry(1.4, 0.34, 0.14), []);

  useEffect(() => {
    return () => {
      tubeCandyTexture.dispose();
      pillarCandyTexture.dispose();
      archPineMap.dispose();
      archPineBump.dispose();
      giantCaneGeometry.dispose();
    };
  }, [
    tubeCandyTexture,
    pillarCandyTexture,
    archPineMap,
    archPineBump,
    giantCaneGeometry,
  ]);

  return (
    <group>
      {/* South Candy-Cane Welcome Arch */}
      <SouthWelcomeArch
        candyTexture={pillarCandyTexture}
        archPineMap={archPineMap}
        archPineBump={archPineBump}
        texLib={texLib}
      />

      {/* 4 Cozy Wood Park Benches (GPU Instanced: 104 -> 7 draw calls) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/bench.glb"
          instances={BENCHES}
          shadowNames={BENCH_SHADOW_NAMES}
        />
      </Suspense>

      {/* 8 Peppermint Candy-Cane Lampposts (GPU Instanced: 80 -> 7 draw calls) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/lamppost.glb"
          instances={LAMP_POSITIONS}
          shadowNames={LAMP_SHADOW_NAMES}
        />
      </Suspense>

      {/* Biscuit Perimeter Fence */}
      <BiscuitPerimeterFence texLib={texLib} />

      {/* 5 Roaming NPC Snowmen throwing snowballs at each other & players */}
      {SNOWMEN.map((snowman, idx) => (
        <ToySnowman
          key={idx}
          index={idx}
          hat={snowman.hat}
          phase={snowman.phase}
          hitMapRef={snowmanHitMapRef}
          snowmanStatesRef={snowmanStatesRef}
          npcSnowballsRef={npcSnowballsRef}
          localPoseRef={localPoseRef}
          remotePlayersRef={remotePlayersRef}
        />
      ))}

      {/* 10 Mini Snowy Pines (GPU Instanced: 230 -> 3 draw calls!) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/mini_pine.glb"
          instances={MINI_PINES}
          shadowNames={PINE_SHADOW_NAMES}
        />
      </Suspense>

      {/* 12 Snowy Holly Bushes with Red Berries (GPU Instanced: 180 -> 4 draw calls!) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/holly_bush.glb"
          instances={HOLLY_BUSHES}
        />
      </Suspense>

      {/* 6 Lollipop & Gumdrop Candy Clusters (GPU Instanced: 48 -> 5 draw calls) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/candy_cluster.glb"
          instances={CANDY_CLUSTERS}
        />
      </Suspense>

      {/* 6 Glowing Pathway Snow Lanterns (GPU Instanced: 30 -> 4 draw calls) */}
      <Suspense fallback={null}>
        <InstancedGLTFGroup
          path="/models/snow_lantern.glb"
          instances={SNOW_LANTERNS}
        />
      </Suspense>

      {/* 6 Oversized Decorative Candy Canes (GPU Instanced: 6 -> 1 draw call) */}
      <GiantCandyCanesInstanced
        geometry={giantCaneGeometry}
        candyTexture={tubeCandyTexture}
      />
    </group>
  );
}
