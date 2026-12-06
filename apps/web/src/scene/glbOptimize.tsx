import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface MergedPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
}

export interface InstanceTransform {
  pos: [number, number, number];
  rotY?: number;
  scale?: number | [number, number, number];
}

// Cache merged parts per GLB scene + shadowKey so merging happens only once per asset
const mergedCache = new WeakMap<THREE.Object3D, Map<string, MergedPart[]>>();

function normalizeGeometry(
  source: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4,
  includeUv: boolean,
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  geo.applyMatrix4(worldMatrix);

  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }

  const keep = new Set(['position', 'normal']);
  if (includeUv) keep.add('uv');

  for (const attrName of Object.keys(geo.attributes)) {
    if (!keep.has(attrName)) {
      geo.deleteAttribute(attrName);
    }
  }

  if (includeUv && !geo.getAttribute('uv')) {
    const count = geo.getAttribute('position').count;
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  return geo;
}

export function getMergedParts(
  scene: THREE.Object3D,
  shadowNames?: readonly string[],
  receiveShadow = true,
): MergedPart[] {
  const shadowKey = `${shadowNames ? shadowNames.join('|') : ''}:${receiveShadow ? 1 : 0}`;
  let perKey = mergedCache.get(scene);
  if (!perKey) {
    perKey = new Map();
    mergedCache.set(scene, perKey);
  }
  const existing = perKey.get(shadowKey);
  if (existing) return existing;

  scene.updateMatrixWorld(true);

  type Bucket = {
    material: THREE.Material;
    castShadow: boolean;
    hasUv: boolean;
    items: Array<{ geometry: THREE.BufferGeometry; matrixWorld: THREE.Matrix4 }>;
  };

  const buckets = new Map<string, Bucket>();

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!obj.geometry || Array.isArray(obj.material)) return;

    const mat = obj.material as THREE.Material;
    const castShadow = shadowNames
      ? shadowNames.some((prefix) => obj.name.startsWith(prefix))
      : false;
    const key = `${mat.uuid}:${castShadow ? 1 : 0}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow,
        hasUv: false,
        items: [],
      };
      buckets.set(key, bucket);
    }

    if (obj.geometry.getAttribute('uv')) {
      bucket.hasUv = true;
    }

    bucket.items.push({
      geometry: obj.geometry,
      matrixWorld: obj.matrixWorld.clone(),
    });
  });

  const parts: MergedPart[] = [];

  for (const bucket of buckets.values()) {
    const normalized: THREE.BufferGeometry[] = [];
    for (const item of bucket.items) {
      normalized.push(normalizeGeometry(item.geometry, item.matrixWorld, bucket.hasUv));
    }

    if (normalized.length === 1) {
      const single = normalized[0]!;
      single.computeBoundingBox();
      single.computeBoundingSphere();
      parts.push({
        geometry: single,
        material: bucket.material,
        castShadow: bucket.castShadow,
        receiveShadow,
      });
    } else if (normalized.length > 1) {
      const merged = mergeGeometries(normalized, false);
      for (const g of normalized) g.dispose();
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        parts.push({
          geometry: merged,
          material: bucket.material,
          castShadow: bucket.castShadow,
          receiveShadow,
        });
      }
    }
  }

  perKey.set(shadowKey, parts);
  return parts;
}

/**
 * Renders a static GLB model merged by material to drastically reduce WebGL draw calls,
 * with static transforms frozen (`matrixAutoUpdate = false`).
 */
export function MergedGLTFModel({
  path,
  shadowNames,
  receiveShadow = true,
  position,
  rotation,
  scale,
}: {
  path: string;
  shadowNames?: readonly string[];
  receiveShadow?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}) {
  const { scene } = useGLTF(path);
  const groupRef = useRef<THREE.Group>(null);
  const shadowKey = shadowNames ? shadowNames.join('|') : '';

  const parts = useMemo(
    () => getMergedParts(scene, shadowNames, receiveShadow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, shadowKey, receiveShadow],
  );

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.updateMatrix();
    group.matrixAutoUpdate = false;
    for (const child of group.children) {
      child.updateMatrix();
      child.matrixAutoUpdate = false;
    }
  }, [parts, position, rotation, scale]);

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      {parts.map((part, idx) => (
        <mesh
          key={idx}
          geometry={part.geometry}
          material={part.material}
          castShadow={part.castShadow}
          receiveShadow={part.receiveShadow}
        />
      ))}
    </group>
  );
}

/**
 * Renders N static placements of a GLB model using GPU Instancing (`InstancedMesh`),
 * collapsing N * M draw calls down to just M (one per unique material in the GLB).
 */
export function InstancedGLTFGroup({
  path,
  instances,
  shadowNames,
  receiveShadow = true,
}: {
  path: string;
  instances: readonly InstanceTransform[];
  shadowNames?: readonly string[];
  receiveShadow?: boolean;
}) {
  const { scene } = useGLTF(path);
  const groupRef = useRef<THREE.Group>(null);
  const shadowKey = shadowNames ? shadowNames.join('|') : '';

  const parts = useMemo(
    () => getMergedParts(scene, shadowNames, receiveShadow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, shadowKey, receiveShadow],
  );

  useEffect(() => {
    const group = groupRef.current;
    if (!group || instances.length === 0) return;

    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i]!;
      dummy.position.set(inst.pos[0], inst.pos[1], inst.pos[2]);
      dummy.rotation.set(0, inst.rotY ?? 0, 0);
      if (Array.isArray(inst.scale)) {
        dummy.scale.set(inst.scale[0], inst.scale[1], inst.scale[2]);
      } else {
        const s = inst.scale ?? 1;
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }

    for (const child of group.children) {
      if (child instanceof THREE.InstancedMesh) {
        for (let i = 0; i < matrices.length; i++) {
          child.setMatrixAt(i, matrices[i]!);
        }
        child.instanceMatrix.needsUpdate = true;
        child.computeBoundingSphere();
        child.updateMatrix();
        child.matrixAutoUpdate = false;
      }
    }

    group.updateMatrix();
    group.matrixAutoUpdate = false;
  }, [parts, instances]);

  if (instances.length === 0) return null;

  return (
    <group ref={groupRef}>
      {parts.map((part, idx) => (
        <instancedMesh
          key={idx}
          args={[part.geometry, part.material, instances.length]}
          castShadow={part.castShadow}
          receiveShadow={part.receiveShadow}
        />
      ))}
    </group>
  );
}
