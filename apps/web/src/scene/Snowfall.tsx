import { useFrame } from '@react-three/fiber';
import { GLOBE_RADIUS } from '@snowglobe/shared';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createSnowflakeTexture } from './palette';

const DEFAULT_SNOW_COUNT = 220;
const MAX_SNOW_RADIUS = GLOBE_RADIUS - 1.3;

const SNOW_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPointSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aMaxH;

  void main() {
    float span = max(0.5, aMaxH - 0.55);
    // Pure GPU cyclic snowfall: zero CPU loops & zero per-frame buffer uploads
    float y = 0.25 + mod(position.y - 0.25 - uTime * aSpeed, span);
    vec3 pos = vec3(
      position.x + sin(uTime * 0.9 + aPhase) * 0.32,
      y,
      position.z + cos(uTime * 0.7 + aPhase) * 0.32
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(uPointSize * (300.0 / max(1.0, -mvPosition.z)), 2.0, 28.0);
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    if (tex.a < 0.05) discard;
    gl_FragColor = vec4(tex.rgb, tex.a * uOpacity);
  }
`;

export function Snowfall({ count = DEFAULT_SNOW_COUNT }: { count?: number }) {
  const snowTexture = useMemo(() => createSnowflakeTexture(), []);

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const maxHeights = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * MAX_SNOW_RADIUS;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const maxH = Math.max(
        2.0,
        Math.sqrt(Math.max(0, MAX_SNOW_RADIUS * MAX_SNOW_RADIUS - r * r)),
      );
      const y = 0.3 + Math.random() * (maxH - 0.5);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      speeds[i] = 1.1 + Math.random() * 1.4;
      phases[i] = Math.random() * Math.PI * 2;
      maxHeights[i] = maxH;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aMaxH', new THREE.BufferAttribute(maxHeights, 1));
    geo.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(0, MAX_SNOW_RADIUS * 0.5, 0),
      MAX_SNOW_RADIUS + 1,
    );
    return geo;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPointSize: { value: 0.28 },
          uMap: { value: snowTexture },
          uOpacity: { value: 0.85 },
        },
        vertexShader: SNOW_VERTEX_SHADER,
        fragmentShader: SNOW_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    [snowTexture],
  );

  const matRef = useRef(material);
  matRef.current = material;

  useEffect(() => {
    return () => {
      snowTexture.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, [snowTexture, geometry, material]);

  useFrame((state) => {
    matRef.current.uniforms.uTime!.value = state.clock.elapsedTime;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
