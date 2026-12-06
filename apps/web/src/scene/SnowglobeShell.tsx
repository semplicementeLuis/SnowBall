import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { GLOBE_RADIUS } from '@snowglobe/shared';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MergedGLTFModel } from './glbOptimize';
import { PALETTE } from './palette';
import { SnowglobeGlass } from './SnowglobeGlass';
import { cloneTexture, getSceneTextures } from './textures';

const PIAZZA_FLOOR_URL = '/models/piazza_floor.glb';
useGLTF.preload(PIAZZA_FLOOR_URL);

const BEAD_COUNT = 36;

interface DistantGlobeDef {
  position: [number, number, number];
  scale: number;
  coreColor: string;
  phase: number;
}

const DISTANT_GLOBES: DistantGlobeDef[] = [
  { position: [-48, -6.5, -36], scale: 0.42, coreColor: '#ffbe6b', phase: 0.4 },
  { position: [44, -6.5, -40], scale: 0.38, coreColor: '#7be0ad', phase: 1.5 },
  { position: [-58, -5.5, 16], scale: 0.36, coreColor: '#ff7b89', phase: 2.3 },
  { position: [56, -5.8, 12], scale: 0.44, coreColor: '#ffd166', phase: 3.7 },
  { position: [-34, -8.0, -56], scale: 0.44, coreColor: '#8ecae6', phase: 5.0 },
];

// Organic snow drifts tucked strictly inside the glass dome (r + maxScale <= 19.35 < GLOBE_RADIUS 20)
const SNOWBANK_MOUNDS: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [
  { pos: [-15.2, -0.18, -9.2], scale: [1.5, 0.62, 1.4] },
  { pos: [15.2, -0.18, -9.2], scale: [1.5, 0.62, 1.4] },
  { pos: [-8.2, -0.18, -15.5], scale: [1.7, 0.72, 1.5] },
  { pos: [8.2, -0.18, -15.5], scale: [1.7, 0.72, 1.5] },
  { pos: [0.0, -0.18, -16.8], scale: [2.2, 0.85, 1.6] },
  { pos: [-16.4, -0.18, 2.5], scale: [1.6, 0.58, 1.6] },
  { pos: [16.4, -0.18, 2.5], scale: [1.6, 0.58, 1.6] },
  { pos: [-12.2, -0.18, 12.6], scale: [1.6, 0.55, 1.5] },
  { pos: [12.2, -0.18, 12.6], scale: [1.6, 0.55, 1.5] },
];

const DISTANT_RADIUS = 12;

/**
 * GPU-Instanced distant snowglobes: collapses 5 separate groups + 5 useFrame hooks + 35 draw calls
 * down to just 6 instanced draw calls and 1 throttled useFrame!
 */
function DistantGlobesInstanced({ globalUserCount }: { globalUserCount: number }) {
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.InstancedMesh>(null);
  const floorRef = useRef<THREE.InstancedMesh>(null);
  const coreRef = useRef<THREE.InstancedMesh>(null);
  const domeRef = useRef<THREE.InstancedMesh>(null);
  const silsRef = useRef<THREE.InstancedMesh>(null);
  const lastUpdateRef = useRef(-1);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const tmpColor = new THREE.Color();
    DISTANT_GLOBES.forEach((g, idx) => {
      const [gx, gy, gz] = g.position;
      const s = g.scale;

      // Pedestal cylinder
      if (baseRef.current) {
        dummy.position.set(gx, gy - 2.1 * s, gz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        baseRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // Gold rim torus
      if (ringRef.current) {
        dummy.position.set(gx, gy - 0.35 * s, gz);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        ringRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // Snow floor circle
      if (floorRef.current) {
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        floorRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // Glowing tree core cone
      if (coreRef.current) {
        dummy.position.set(gx, gy + 2.4 * s, gz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        coreRef.current.setMatrixAt(idx, dummy.matrix);
        tmpColor.set(g.coreColor);
        coreRef.current.setColorAt(idx, tmpColor);
      }

      // Glass dome
      if (domeRef.current) {
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        domeRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // Initial silhouette colors
      if (silsRef.current) {
        for (let k = 0; k < 3; k++) {
          tmpColor.set(PALETTE.gumdrops[k % PALETTE.gumdrops.length]!);
          silsRef.current.setColorAt(idx * 3 + k, tmpColor);
        }
      }
    });

    for (const ref of [baseRef, ringRef, floorRef, coreRef, domeRef]) {
      const m = ref.current;
      if (m) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
        m.updateMatrix();
        m.matrixAutoUpdate = false;
      }
    }
    if (silsRef.current?.instanceColor) {
      silsRef.current.instanceColor.needsUpdate = true;
    }
  }, [dummy]);

  useFrame((state) => {
    const sils = silsRef.current;
    if (!sils) return;
    const elapsed = state.clock.elapsedTime;
    // Distant globes only need ~15Hz animation updates
    if (elapsed - lastUpdateRef.current < 0.066) return;
    lastUpdateRef.current = elapsed;

    const speedBoost = 1 + Math.min(2.2, globalUserCount * 0.08);
    const xOffsets = [-3.2, 0.4, 3.5];

    let idx = 0;
    for (let gIdx = 0; gIdx < DISTANT_GLOBES.length; gIdx++) {
      const g = DISTANT_GLOBES[gIdx]!;
      const t = elapsed * speedBoost + g.phase;
      const [gx, gy, gz] = g.position;
      const s = g.scale;

      for (let k = 0; k < 3; k++) {
        const yOff = 0.65 + Math.abs(Math.sin(t * 2.1 + k * 1.4)) * 0.35;
        dummy.position.set(
          gx + xOffsets[k]! * s,
          gy + yOff * s,
          gz + (k === 1 ? 3.2 : -1.5) * s,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        sils.setMatrixAt(idx++, dummy.matrix);
      }
    }
    sils.instanceMatrix.needsUpdate = true;
  });

  const count = DISTANT_GLOBES.length;

  return (
    <group>
      <instancedMesh ref={baseRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[DISTANT_RADIUS * 0.98, DISTANT_RADIUS * 1.12, 3.8, 18]} />
        <meshStandardMaterial color={PALETTE.baseCrimson} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={ringRef} args={[undefined, undefined, count]}>
        <torusGeometry args={[DISTANT_RADIUS * 0.99, 0.45, 8, 20]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.5} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={floorRef} args={[undefined, undefined, count]}>
        <circleGeometry args={[DISTANT_RADIUS, 18]} />
        <meshStandardMaterial color={PALETTE.snowShadow} roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={coreRef} args={[undefined, undefined, count]}>
        <coneGeometry args={[2.2, 5.2, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={silsRef} args={[undefined, undefined, count * 3]} frustumCulled={false}>
        <capsuleGeometry args={[0.55, 0.7, 3, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={domeRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[DISTANT_RADIUS, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial color="#a8d5ff" transparent opacity={0.22} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

export function SnowglobeShell({
  globalUserCount = 1,
  showDistantGlobes = true,
}: {
  globalUserCount?: number;
  showDistantGlobes?: boolean;
}) {
  const staticGroupRef = useRef<THREE.Group>(null);
  const beadsRef = useRef<THREE.InstancedMesh>(null);
  const snowbanksRef = useRef<THREE.InstancedMesh>(null);
  const texLib = useMemo(() => getSceneTextures(), []);

  const tiled = useMemo(
    () => ({
      snowGroundMap: cloneTexture(texLib.snow.map, 7, 7),
      snowGroundBump: cloneTexture(texLib.snow.bumpMap, 7, 7),
      snowGroundRough: cloneTexture(texLib.snow.roughnessMap!, 7, 7),
      snowRimMap: cloneTexture(texLib.snow.map, 14, 1),
      snowRimBump: cloneTexture(texLib.snow.bumpMap, 14, 1),
      snowBankMap: cloneTexture(texLib.snow.map, 2, 2),
      snowBankBump: cloneTexture(texLib.snow.bumpMap, 2, 2),
      pedestalMap: cloneTexture(texLib.pedestalOrnate.map, 6, 1),
      pedestalBump: cloneTexture(texLib.pedestalOrnate.bumpMap, 6, 1),
    }),
    [texLib],
  );

  useEffect(() => {
    return () => {
      Object.values(tiled).forEach((t) => t.dispose());
    };
  }, [tiled]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    const beads = beadsRef.current;
    if (beads) {
      const beadRingRadius = GLOBE_RADIUS + 1.05;
      for (let i = 0; i < BEAD_COUNT; i++) {
        const angle = (i / BEAD_COUNT) * Math.PI * 2;
        dummy.position.set(
          Math.cos(angle) * beadRingRadius,
          -2.25,
          Math.sin(angle) * beadRingRadius,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        beads.setMatrixAt(i, dummy.matrix);
      }
      beads.instanceMatrix.needsUpdate = true;
      beads.computeBoundingSphere();
    }

    const banks = snowbanksRef.current;
    if (banks) {
      SNOWBANK_MOUNDS.forEach((mound, idx) => {
        dummy.position.set(mound.pos[0], mound.pos[1], mound.pos[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(mound.scale[0], mound.scale[1], mound.scale[2]);
        dummy.updateMatrix();
        banks.setMatrixAt(idx, dummy.matrix);
      });
      banks.instanceMatrix.needsUpdate = true;
      banks.computeBoundingSphere();
    }

    const staticGroup = staticGroupRef.current;
    if (staticGroup) {
      staticGroup.traverse((obj) => {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      });
    }
  }, [tiled]);

  return (
    <group>
      <group ref={staticGroupRef}>
        {/* Tiered Ornate Crimson-and-Gold Toy Pedestal Base (y = -5.4 to 0) */}
        <group>
          <mesh position={[0, -0.95, 0]} receiveShadow>
            <cylinderGeometry args={[GLOBE_RADIUS + 0.35, GLOBE_RADIUS + 0.95, 1.8, 48]} />
            <meshStandardMaterial
              color="#ffffff"
              map={tiled.pedestalMap}
              bumpMap={tiled.pedestalBump}
              bumpScale={0.07}
              roughness={0.28}
              metalness={0.12}
            />
          </mesh>
          <mesh position={[0, -2.55, 0]} receiveShadow>
            <cylinderGeometry args={[GLOBE_RADIUS + 1.0, GLOBE_RADIUS + 1.45, 1.5, 48]} />
            <meshStandardMaterial
              color="#ffeded"
              map={tiled.pedestalMap}
              bumpMap={tiled.pedestalBump}
              bumpScale={0.07}
              roughness={0.25}
              metalness={0.12}
            />
          </mesh>
          <mesh position={[0, -4.35, 0]} receiveShadow>
            <cylinderGeometry args={[GLOBE_RADIUS + 1.5, GLOBE_RADIUS + 2.35, 2.1, 48]} />
            <meshStandardMaterial
              color="#ffffff"
              map={tiled.pedestalMap}
              bumpMap={tiled.pedestalBump}
              bumpScale={0.07}
              roughness={0.32}
              metalness={0.14}
            />
          </mesh>
          <mesh position={[0, -1.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[GLOBE_RADIUS + 0.92, 0.24, 12, 48]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.62} roughness={0.22} />
          </mesh>
          <mesh position={[0, -3.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[GLOBE_RADIUS + 1.48, 0.28, 12, 48]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.62} roughness={0.22} />
          </mesh>
          <instancedMesh ref={beadsRef} args={[undefined, undefined, BEAD_COUNT]}>
            <sphereGeometry args={[0.26, 8, 8]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.68} roughness={0.2} />
          </instancedMesh>
        </group>

        {/* Soft snowy rim collar tucked strictly inside the glass dome (outer edge = 19.96 < 20.0) */}
        <mesh
          position={[0, 0.04, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1, 1, 0.45]}
          receiveShadow
        >
          <torusGeometry args={[GLOBE_RADIUS - 0.52, 0.48, 14, 48]} />
          <meshStandardMaterial
            color="#f4f8ff"
            map={tiled.snowRimMap}
            bumpMap={tiled.snowRimBump}
            bumpScale={0.06}
            roughness={0.85}
          />
        </mesh>

        {/* Main Snowy Plaza Disc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <circleGeometry args={[GLOBE_RADIUS, 48]} />
          <meshStandardMaterial
            color="#ffffff"
            map={tiled.snowGroundMap}
            bumpMap={tiled.snowGroundBump}
            bumpScale={0.08}
            roughnessMap={tiled.snowGroundRough}
            roughness={0.88}
          />
        </mesh>

        {/* Outer Rim Snowbank Mounds (GPU Instanced: 9 -> 1 draw call) */}
        <instancedMesh
          key={SNOWBANK_MOUNDS.length}
          ref={snowbanksRef}
          args={[undefined, undefined, SNOWBANK_MOUNDS.length]}
          receiveShadow
        >
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial
            color="#eef5ff"
            map={tiled.snowBankMap}
            bumpMap={tiled.snowBankBump}
            bumpScale={0.07}
            roughness={0.88}
          />
        </instancedMesh>
      </group>

      {/* Central 3D Sculpted Cobblestone Piazza with Beveled Curb (Merged GLB: 92 -> 8 draw calls) */}
      <Suspense fallback={null}>
        <MergedGLTFModel path={PIAZZA_FLOOR_URL} position={[0, 0.005, 0]} />
      </Suspense>

      {/* Glossy Dual-Sided Glass Snowglobe Dome */}
      <SnowglobeGlass />

      {/* 5 Distant Exterior Snowglobes (GPU Instanced, skipped in Eco mode) */}
      {showDistantGlobes && <DistantGlobesInstanced globalUserCount={globalUserCount} />}
    </group>
  );
}
