import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from './palette';
import { STRING_LIGHT_SPANS, type StringLightSpan } from './plazaLayout';

interface BulbDef {
  pos: [number, number, number];
  color: THREE.Color;
  phase: number;
}

function buildSpan(span: StringLightSpan, spanIdx: number): {
  cableGeometry: THREE.TubeGeometry;
  bulbs: BulbDef[];
} {
  const start = new THREE.Vector3(...span.start);
  const end = new THREE.Vector3(...span.end);
  const mid = start.clone().lerp(end, 0.5);
  mid.y -= span.sag;

  const curve = new THREE.CatmullRomCurve3([start, mid, end]);
  const cableGeometry = new THREE.TubeGeometry(curve, 10, 0.024, 5, false);

  const bulbs: BulbDef[] = [];
  for (let i = 0; i < span.bulbs; i++) {
    const t = span.bulbs === 1 ? 0.5 : 0.08 + (i / (span.bulbs - 1)) * 0.84;
    const pt = curve.getPoint(t);
    const hex =
      PALETTE.stringLights[(i + spanIdx) % PALETTE.stringLights.length] ?? '#ffd166';
    bulbs.push({
      pos: [pt.x, pt.y - 0.05, pt.z],
      color: new THREE.Color(hex),
      phase: spanIdx * 0.9 + i * 0.75,
    });
  }

  return { cableGeometry, bulbs };
}

export function ChristmasLights() {
  const bulbsMeshRef = useRef<THREE.InstancedMesh>(null);
  const cableMeshRef = useRef<THREE.Mesh>(null);
  const lastUpdateRef = useRef(-1);

  const { mergedCablesGeo, allBulbs } = useMemo(() => {
    const built = STRING_LIGHT_SPANS.map((span, idx) => buildSpan(span, idx));
    const cableGeos = built.map((b) => b.cableGeometry);
    const merged = mergeGeometries(cableGeos, false);
    for (const g of cableGeos) g.dispose();
    if (merged) {
      merged.computeBoundingSphere();
    }
    return {
      mergedCablesGeo: merged,
      allBulbs: built.flatMap((b) => b.bulbs),
    };
  }, []);

  useEffect(() => {
    return () => {
      mergedCablesGeo?.dispose();
    };
  }, [mergedCablesGeo]);

  const tempColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (cableMeshRef.current) {
      cableMeshRef.current.updateMatrix();
      cableMeshRef.current.matrixAutoUpdate = false;
    }
    const mesh = bulbsMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < allBulbs.length; i++) {
      const b = allBulbs[i]!;
      dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, b.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [allBulbs]);

  useFrame((state) => {
    const mesh = bulbsMeshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    // Throttle twinkle color buffer uploads to ~18Hz (imperceptible difference, 3-6x less GPU bus traffic)
    if (t - lastUpdateRef.current < 0.055) return;
    lastUpdateRef.current = t;

    for (let i = 0; i < allBulbs.length; i++) {
      const b = allBulbs[i]!;
      const brightness = 0.85 + Math.sin(t * 3.2 + b.phase) * 0.45;
      tempColor.copy(b.color).multiplyScalar(brightness);
      mesh.setColorAt(i, tempColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {/* Single merged mesh for all hanging dark-cocoa cables */}
      {mergedCablesGeo && (
        <mesh ref={cableMeshRef} geometry={mergedCablesGeo}>
          <meshStandardMaterial color={PALETTE.darkCocoa} roughness={0.85} />
        </mesh>
      )}

      {/* Single InstancedMesh for all twinkling festive bulbs */}
      <instancedMesh
        ref={bulbsMeshRef}
        args={[undefined, undefined, allBulbs.length]}
      >
        <sphereGeometry args={[0.085, 6, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
