import { GLOBE_RADIUS } from '@snowglobe/shared';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  uniform float uRadius;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vNormY;
  varying vec3 vLocalDir;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vNormY = clamp(position.y / uRadius, 0.0, 1.0);
    vLocalDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vNormY;
  varying vec3 vLocalDir;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = gl_FrontFacing ? normalize(vWorldNormal) : -normalize(vWorldNormal);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    vec3 iceBlue = vec3(0.74, 0.91, 1.0);
    vec3 pureWhite = vec3(0.97, 0.99, 1.0);
    vec3 warmGold = vec3(1.0, 0.83, 0.48);

    vec3 color = iceBlue;
    float alpha = 0.06;

    if (gl_FrontFacing) {
      // OUTSIDE VIEW (Diorama Orbit): crisp spherical glass silhouette + sleek edge highlights
      float fresnel = pow(1.0 - ndotv, 2.45);
      float sharpRim = smoothstep(0.64, 0.96, 1.0 - ndotv);

      // Sleek curved glossy glass highlight tucked along upper-left dome edge (clear center)
      vec3 H1 = normalize(normalize(vec3(-0.76, 0.62, 0.34)) + V);
      float specSoft1 = pow(max(dot(N, H1), 0.0), 68.0);
      float specCrisp1 = smoothstep(0.966, 0.986, dot(N, H1));

      // Secondary glint on upper-right edge
      vec3 H2 = normalize(normalize(vec3(0.78, 0.56, 0.32)) + V);
      float specSoft2 = pow(max(dot(N, H2), 0.0), 80.0);
      float specCrisp2 = smoothstep(0.974, 0.990, dot(N, H2));

      // Lower rim warm bounce from village lights
      float lowerBand = smoothstep(0.24, 0.0, vNormY);

      color = mix(iceBlue, pureWhite, clamp(fresnel * 0.8 + specSoft1 * 0.7 + specCrisp1, 0.0, 1.0));
      color = mix(color, warmGold, lowerBand * 0.28);

      alpha = 0.035
        + fresnel * 0.56
        + sharpRim * 0.24
        + specSoft1 * 0.28
        + specCrisp1 * 0.42
        + specSoft2 * 0.20
        + specCrisp2 * 0.30
        + lowerBand * 0.14;
    } else {
      // INSIDE VIEW (First-Person): curved enclosing glass dome walls, frosted base rim & overhead arcs
      float innerFresnel = pow(1.0 - ndotv, 1.55);

      // Curved icy-warm glass band meeting the snowy perimeter
      float baseRim = smoothstep(0.28, 0.0, vNormY);

      // Overhead curved specular reflection arcs gliding across the inner dome ceiling
      vec3 R = reflect(-V, N);
      float arc1 = smoothstep(0.84, 0.96, dot(normalize(vLocalDir), normalize(vec3(-0.48, 0.72, -0.45))));
      float arc2 = smoothstep(0.86, 0.97, dot(normalize(vLocalDir), normalize(vec3(0.54, 0.68, 0.38))));
      float skySheen = pow(max(R.y, 0.0), 3.0) * 0.16;

      // Subtle latitude glass curvature lines high up on the dome so overhead glass reads clearly
      float upperCurve = smoothstep(0.25, 0.95, vNormY);
      float shimmerRibbon = smoothstep(0.92, 0.995, abs(sin(vLocalDir.y * 9.0 + vLocalDir.x * 2.5))) * 0.06 * upperCurve;

      color = mix(iceBlue, pureWhite, clamp(innerFresnel * 0.6 + arc1 * 0.5 + arc2 * 0.4, 0.0, 1.0));
      color = mix(color, warmGold, baseRim * 0.32);

      alpha = 0.045
        + innerFresnel * 0.24
        + baseRim * 0.22
        + arc1 * 0.16
        + arc2 * 0.13
        + skySheen * 0.38
        + shimmerRibbon;
    }

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.84));
  }
`;

export function SnowglobeGlass() {
  const glassMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uRadius: { value: GLOBE_RADIUS },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const g = groupRef.current;
    if (g) {
      g.traverse((obj) => {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      });
    }
    return () => {
      glassMaterial.dispose();
    };
  }, [glassMaterial]);

  return (
    <group ref={groupRef}>
      {/* Main dual-sided curved glass snowglobe hemisphere */}
      <mesh renderOrder={10} material={glassMaterial}>
        <sphereGeometry args={[GLOBE_RADIUS, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>

      {/* Curved glass bevel collar where the dome seats into the snow rim */}
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={11}>
        <torusGeometry args={[GLOBE_RADIUS - 0.12, 0.24, 8, 36]} />
        <meshStandardMaterial
          color="#d4f1ff"
          transparent
          opacity={0.34}
          roughness={0.12}
          metalness={0.15}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
