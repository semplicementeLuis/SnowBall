import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MergedGLTFModel } from './glbOptimize';

export type CottageVariant =
  | 'tower'
  | 'lshape'
  | 'wide'
  | 'tiny'
  | 'mansard'
  | 'workshop';

export interface GingerbreadHouseProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  variant?: CottageVariant;
}

const COTTAGE_MODEL_PATHS: Record<CottageVariant, string> = {
  tower: '/models/cottage_tower.glb',
  lshape: '/models/cottage_lshape.glb',
  wide: '/models/cottage_wide.glb',
  tiny: '/models/cottage_tiny.glb',
  mansard: '/models/cottage_mansard.glb',
  workshop: '/models/cottage_workshop.glb',
};

const COTTAGE_SHADOW_PREFIXES = ['main_', 'foundation_', 'tower_', 'mansard_'] as const;

const CHIMNEY_SMOKE_POS: Record<CottageVariant, [number, number, number]> = {
  tower: [-1.1, 5.75, -0.65],
  lshape: [-0.75, 4.55, -0.55],
  wide: [-1.55, 4.4, -0.45],
  tiny: [0.68, 4.1, -0.45],
  mansard: [-1.85, 4.62, -0.35],
  workshop: [-1.15, 4.48, -0.55],
};

export function GingerbreadHouse({
  position,
  rotationY = 0,
  scale = 1,
  variant = 'tower',
}: GingerbreadHouseProps) {
  return (
    <Suspense fallback={null}>
      <MergedGLTFModel
        path={COTTAGE_MODEL_PATHS[variant]}
        shadowNames={COTTAGE_SHADOW_PREFIXES}
        position={position}
        rotation={[0, rotationY, 0]}
        scale={scale}
      />
    </Suspense>
  );
}

/**
 * Single InstancedMesh + single throttled useFrame for ALL cottage chimney smoke puffs
 * (replaces 6 useFrame hooks + 18 individual draw calls with 1 draw call).
 */
export function CottageSmokeSystem({
  cottages,
}: {
  cottages: ReadonlyArray<{
    pos: [number, number, number];
    rotY: number;
    scale: number;
    variant: CottageVariant;
  }>;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const lastUpdateRef = useRef(-1);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const emitters = useMemo(() => {
    return cottages.map((c) => {
      const local = CHIMNEY_SMOKE_POS[c.variant];
      const cos = Math.cos(c.rotY);
      const sin = Math.sin(c.rotY);
      const lx = local[0] * c.scale;
      const ly = local[1] * c.scale;
      const lz = local[2] * c.scale;
      return {
        x: c.pos[0] + lx * cos + lz * sin,
        y: c.pos[1] + ly,
        z: c.pos[2] - lx * sin + lz * cos,
        scale: c.scale,
      };
    });
  }, [cottages]);

  const totalPuffs = emitters.length * 3;

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.frustumCulled = false;
  }, []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    // Update chimney smoke at ~24Hz (silky smooth for slow rising puffs, half the CPU/GPU traffic)
    if (t - lastUpdateRef.current < 0.04) return;
    lastUpdateRef.current = t;

    let idx = 0;
    for (let cIdx = 0; cIdx < emitters.length; cIdx++) {
      const em = emitters[cIdx]!;
      for (let p = 0; p < 3; p++) {
        const cycle = (t * 0.45 + p * 0.33 + cIdx * 0.17) % 1;
        dummy.position.set(
          em.x + Math.sin(t * 1.6 + p + cIdx) * 0.14 * em.scale,
          em.y + (0.2 + cycle * 1.45) * em.scale,
          em.z,
        );
        const s = (0.75 + cycle * 0.65) * (1 - cycle * 0.45) * em.scale;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, totalPuffs]}>
      <sphereGeometry args={[0.17, 6, 5]} />
      <meshBasicMaterial color="#eef6ff" transparent opacity={0.42} depthWrite={false} />
    </instancedMesh>
  );
}

for (const path of Object.values(COTTAGE_MODEL_PATHS)) {
  useGLTF.preload(path);
}
