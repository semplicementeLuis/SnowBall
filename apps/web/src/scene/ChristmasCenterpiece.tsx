import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { BtcMarketSnapshot } from '../hooks/useBtcPrice';
import { MergedGLTFModel } from './glbOptimize';
import {
  PALETTE,
  createSnowflakeTexture,
} from './palette';
import { COCOA_KIOSK, GRAND_TREE, TRADINGVIEW_BILLBOARD } from './plazaLayout';
import { drawTradingViewChart } from './tradingViewCanvas';

const BURST_COUNT = 40;
const PUMP_COLOR = new THREE.Color('#22c55e');
const DUMP_COLOR = new THREE.Color('#ef4444');
const GOLD_BASE_COLOR = new THREE.Color(PALETTE.gold);

function PulseCelebrationBurst({
  marketRef,
}: {
  marketRef: MutableRefObject<BtcMarketSnapshot>;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);
  const lastBurstTsRef = useRef(0);
  const velocitiesRef = useRef<Float32Array>(new Float32Array(BURST_COUNT * 3));

  const spriteTex = useMemo(() => createSnowflakeTexture(), []);
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(BURST_COUNT * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      spriteTex.dispose();
      geometry.dispose();
    };
  }, [spriteTex, geometry]);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    const mat = matRef.current;
    if (!pts || !mat) return;

    const pulse = marketRef.current.pulse;
    const now = Date.now();
    if (!pulse || now - pulse.ts > 2200) {
      if (pts.visible) pts.visible = false;
      return;
    }

    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const pos = attr.array as Float32Array;
    const vel = velocitiesRef.current;

    if (pulse.ts !== lastBurstTsRef.current) {
      lastBurstTsRef.current = pulse.ts;
      mat.color.set(pulse.direction === 'pump' ? '#4ade80' : '#f87171');
      for (let i = 0; i < BURST_COUNT; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 2.2;
        pos[i * 3 + 1] = 0;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;

        const angle = Math.random() * Math.PI * 2;
        const speed = 2.0 + Math.random() * 3.8;
        vel[i * 3] = Math.cos(angle) * speed;
        vel[i * 3 + 1] = 3.2 + Math.random() * 3.8;
        vel[i * 3 + 2] = Math.sin(angle) * speed;
      }
    }

    pts.visible = true;
    const dt = Math.min(delta, 0.05);
    const progress = (now - pulse.ts) / 2200;
    mat.opacity = Math.max(0, 1 - progress);

    for (let i = 0; i < BURST_COUNT; i++) {
      vel[i * 3 + 1] = (vel[i * 3 + 1] ?? 0) - 6.5 * dt;
      pos[i * 3] = (pos[i * 3] ?? 0) + (vel[i * 3] ?? 0) * dt;
      pos[i * 3 + 1] = (pos[i * 3 + 1] ?? 0) + (vel[i * 3 + 1] ?? 0) * dt;
      pos[i * 3 + 2] = (pos[i * 3 + 2] ?? 0) + (vel[i * 3 + 2] ?? 0) * dt;
    }
    attr.needsUpdate = true;
  });

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      position={[0, 7.6, -11.2]}
      visible={false}
      frustumCulled={false}
    >
      <pointsMaterial
        ref={matRef}
        map={spriteTex}
        size={0.42}
        transparent
        opacity={1}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

const TREE_LED_COLORS = [
  new THREE.Color('#ff2e4c'),
  new THREE.Color('#ffd166'),
  new THREE.Color('#2ec4b6'),
  new THREE.Color('#4cc9f0'),
  new THREE.Color('#ff6b9d'),
];
const TREE_LED_OFF = new THREE.Color('#3b2f1a');
const TREE_SHADOW_NAMES = ['tree_tier_', 'tree_trunk', 'gift_'] as const;
const BILLBOARD_SHADOW_NAMES = ['bb_frame_main', 'bb_roof_', 'bb_base_'] as const;
const KIOSK_SHADOW_NAMES = ['kiosk_base', 'kiosk_counter', 'kiosk_back', 'kiosk_roof'] as const;

function GrandTreeModel() {
  const ledsRef = useRef<THREE.InstancedMesh>(null);
  const lastBeatRef = useRef(-1);

  const ledData = useMemo(() => {
    // Exact 5-tier tree profile matching build_grand_tree.py so every LED hugs the boughs!
    const tiers: ReadonlyArray<[number, number, number, number, number]> = [
      [1.05, 2.05, 2.75, 9, 0.0],
      [2.3, 1.85, 2.25, 8, 0.35],
      [3.45, 1.65, 1.75, 7, 0.18],
      [4.5, 1.45, 1.25, 6, 0.45],
      [5.45, 1.35, 0.78, 5, 0.12],
    ];
    const items: Array<{ pos: [number, number, number]; color: THREE.Color; channel: number }> = [];
    let idx = 0;
    tiers.forEach(([bz, h, rad, lobes, twist], tIdx) => {
      const count = 14 - tIdx * 2; // 14, 12, 10, 8, 6 = 50 LEDs total
      for (let i = 0; i < count; i++) {
        const u = i / count;
        const angle = u * Math.PI * 2 + twist + tIdx * 0.4;
        const zf = 0.24 + (i % 2) * 0.24; // staggered cleanly on lower & mid tier slopes
        // Linear interpolation of tier ring profile [(0, 1.0, 0.14), (0.38, 0.72, 0.08), (0.75, 0.36, 0.03)]
        const rf = zf <= 0.38
          ? 1.0 - (0.28 * zf) / 0.38
          : 0.72 - (0.36 * (zf - 0.38)) / 0.37;
        const wf = zf <= 0.38
          ? 0.14 - (0.06 * zf) / 0.38
          : 0.08 - (0.05 * (zf - 0.38)) / 0.37;
        const lw = Math.cos(angle * lobes);
        const r = rad * rf * (1 + wf * lw) + 0.045;
        const droop = -0.14 * (1 - zf) * (0.5 + 0.5 * lw);
        const y = bz + zf * h + droop;
        // Blender (x, y, z) -> Three.js (x, z, -y)
        items.push({
          pos: [Math.cos(angle) * r, y, -Math.sin(angle) * r],
          color: TREE_LED_COLORS[idx % TREE_LED_COLORS.length]!,
          channel: idx % 4,
        });
        idx++;
      }
    });
    return items;
  }, []);

  const tempColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const mesh = ledsRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ledData.length; i++) {
      const l = ledData[i]!;
      dummy.position.set(l.pos[0], l.pos[1], l.pos[2]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, l.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [ledData]);

  useFrame((state) => {
    const mesh = ledsRef.current;
    if (!mesh) return;
    const beat = Math.floor(state.clock.elapsedTime * 2.2) % 4;
    // Only upload GPU instanceColor buffer when beat actually changes (2.2Hz instead of 60-120Hz!)
    if (beat === lastBeatRef.current) return;
    lastBeatRef.current = beat;

    for (let i = 0; i < ledData.length; i++) {
      const l = ledData[i]!;
      const isOn = l.channel === beat || l.channel === (beat + 2) % 4;
      if (isOn) {
        tempColor.copy(l.color).multiplyScalar(1.45);
      } else {
        tempColor.copy(TREE_LED_OFF);
      }
      mesh.setColorAt(i, tempColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <MergedGLTFModel path="/models/grand_tree.glb" shadowNames={TREE_SHADOW_NAMES} />
      <instancedMesh
        ref={ledsRef}
        args={[undefined, undefined, ledData.length]}
      >
        <sphereGeometry args={[0.052, 6, 5]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

useGLTF.preload('/models/grand_tree.glb');
useGLTF.preload('/models/cocoa_kiosk.glb');
useGLTF.preload('/models/btc_billboard.glb');

export function ChristmasCenterpiece({
  marketRef,
}: {
  marketRef: MutableRefObject<BtcMarketSnapshot>;
}) {
  const marqueeRef = useRef<THREE.InstancedMesh>(null);
  const lastDrawnUpdateRef = useRef(-1);
  const lastRedrawMsRef = useRef(0);
  const lastMarqueeUpdateRef = useRef(-1);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const { tvCanvas, tvCtx, tvTexture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawTradingViewChart(ctx, marketRef.current, Date.now());
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2;
    texture.needsUpdate = true;
    return { tvCanvas: canvas, tvCtx: ctx, tvTexture: texture };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      tvTexture.dispose();
      tvCanvas.width = 0;
    };
  }, [tvTexture, tvCanvas]);

  const marqueeBulbs = useMemo(() => {
    const bulbs: Array<[number, number, number]> = [];
    const cols = 15;
    for (let i = 0; i < cols; i++) {
      const x = -4.2 + (i / (cols - 1)) * 8.4;
      bulbs.push([x, 6.92, 0.38]);
      bulbs.push([x, 1.98, 0.36]);
    }
    return bulbs;
  }, []);

  useEffect(() => {
    const mesh = marqueeRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < marqueeBulbs.length; i++) {
      const pos = marqueeBulbs[i]!;
      dummy.position.set(pos[0], pos[1], pos[2]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, GOLD_BASE_COLOR);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [marqueeBulbs]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const now = Date.now();
    const snap = marketRef.current;

    // Redraw live TradingView chart on new ticks (max 2Hz) or 1s countdown timer (1Hz)
    const elapsedSinceDraw = now - lastRedrawMsRef.current;
    const needsTickRedraw = snap.lastUpdateMs !== lastDrawnUpdateRef.current && elapsedSinceDraw >= 500;
    const needsTimerRedraw = elapsedSinceDraw >= 1000;
    if (tvCtx && !document.hidden && (needsTickRedraw || needsTimerRedraw)) {
      drawTradingViewChart(tvCtx, snap, now);
      tvTexture.needsUpdate = true;
      lastDrawnUpdateRef.current = snap.lastUpdateMs;
      lastRedrawMsRef.current = now;
    }

    // Update instanced marquee bulbs at ~18Hz (30 meshes -> 1 InstancedMesh)
    const marquee = marqueeRef.current;
    if (marquee && t - lastMarqueeUpdateRef.current >= 0.055) {
      lastMarqueeUpdateRef.current = t;
      const pulse = snap.pulse;
      const pulseAge = pulse ? now - pulse.ts : Infinity;
      const pulseWeight = pulse && pulseAge < 2500 ? 1 - pulseAge / 2500 : 0;
      const pulseColor = pulse?.direction === 'pump' ? PUMP_COLOR : DUMP_COLOR;

      for (let i = 0; i < marqueeBulbs.length; i++) {
        if (pulseWeight > 0) {
          const b = 1.15 + pulseWeight * 0.45 + Math.sin(t * 10 + i) * 0.25;
          tempColor.copy(GOLD_BASE_COLOR).lerp(pulseColor, pulseWeight).multiplyScalar(b);
        } else {
          const b = 0.9 + Math.sin(t * 4.0 + i * 0.55) * 0.35;
          tempColor.copy(GOLD_BASE_COLOR).multiplyScalar(b);
        }
        marquee.setColorAt(i, tempColor);
      }
      if (marquee.instanceColor) marquee.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1. GIANT TRADINGVIEW-READY BTC BILLBOARD at [0, 0, -11.4] */}
      <group
        position={[TRADINGVIEW_BILLBOARD.x, 0, TRADINGVIEW_BILLBOARD.z]}
        rotation={[0, TRADINGVIEW_BILLBOARD.rotY, 0]}
      >
        <Suspense fallback={null}>
          <MergedGLTFModel
            path="/models/btc_billboard.glb"
            shadowNames={BILLBOARD_SHADOW_NAMES}
          />
        </Suspense>

        {/* Huge 8.4m x 4.2m TradingView Chart Screen */}
        <mesh position={[0, 4.45, 0.31]}>
          <planeGeometry args={[8.4, 4.2]} />
          <meshStandardMaterial
            map={tvTexture}
            emissive="#ffffff"
            emissiveMap={tvTexture}
            emissiveIntensity={0.72}
            roughness={0.92}
            metalness={0}
          />
        </mesh>

        {/* Single InstancedMesh for all 30 twinkling marquee bulbs */}
        <instancedMesh
          ref={marqueeRef}
          args={[undefined, undefined, marqueeBulbs.length]}
        >
          <sphereGeometry args={[0.055, 6, 6]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      </group>

      {/* 2. GRAND CHRISTMAS TREE at [-7.6, 0, -8.4] */}
      <group position={[GRAND_TREE.x, 0, GRAND_TREE.z]}>
        <Suspense fallback={null}>
          <GrandTreeModel />
        </Suspense>
      </group>

      {/* 3. COZY HOT-COCOA & GIFT MARKET STALL at [7.6, 0, -8.4] */}
      <group
        position={[COCOA_KIOSK.x, 0, COCOA_KIOSK.z]}
        rotation={[0, COCOA_KIOSK.rotY, 0]}
      >
        <Suspense fallback={null}>
          <MergedGLTFModel
            path="/models/cocoa_kiosk.glb"
            shadowNames={KIOSK_SHADOW_NAMES}
          />
        </Suspense>
      </group>

      {/* Celebratory Pump/Dump burst above Giant Billboard crest */}
      <PulseCelebrationBurst marketRef={marketRef} />
    </group>
  );
}
