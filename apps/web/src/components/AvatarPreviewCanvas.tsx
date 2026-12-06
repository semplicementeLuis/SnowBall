import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { PlayerProfile } from '@snowglobe/shared';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FestiveAvatarModel } from '../scene/FestiveAvatarModel';
import { createCandyStripeTexture, PALETTE } from '../scene/palette';
import { createKnittedWoolSet } from '../scene/textures';

function PreviewPacer({ isDraggingRef }: { isDraggingRef: MutableRefObject<boolean> }) {
  const { invalidate } = useThree();

  useEffect(() => {
    let rafId = 0;
    let lastAt = 0;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) return;
      // 30 FPS idle turntable, 50 FPS while actively dragging — keeps dual-canvas entry cool
      const budget = isDraggingRef.current ? 1000 / 50 : 1000 / 30;
      if (now - lastAt < budget - 1.2) return;
      lastAt = now;
      invalidate();
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [invalidate, isDraggingRef]);

  return null;
}

function PreviewScene({
  profile,
  yawOffsetRef,
  isDraggingRef,
}: {
  profile: PlayerProfile;
  yawOffsetRef: MutableRefObject<number>;
  isDraggingRef: MutableRefObject<boolean>;
}) {
  const turntableRef = useRef<THREE.Group>(null);

  // Create textures strictly owned by this preview Canvas WebGL context
  const woolSet = useMemo(() => createKnittedWoolSet(), []);
  const scarfStripeTex = useMemo(() => createCandyStripeTexture(2, 1), []);

  useEffect(() => {
    return () => {
      woolSet.map.dispose();
      woolSet.bumpMap.dispose();
      scarfStripeTex.dispose();
    };
  }, [woolSet, scarfStripeTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!isDraggingRef.current) {
      yawOffsetRef.current += dt * 0.42;
    }
    if (turntableRef.current) {
      turntableRef.current.rotation.y = yawOffsetRef.current;
    }
  });

  return (
    <>
      <PreviewPacer isDraggingRef={isDraggingRef} />
      <hemisphereLight args={['#b8d8ff', '#ffe2c2', 1.15]} />
      <directionalLight position={[2.8, 4.5, 3.6]} intensity={1.65} color="#fff6e6" />
      <directionalLight position={[-3.2, 2.2, -2.5]} intensity={0.75} color="#8ac4ff" />

      <group position={[0, -0.9, 0]} ref={turntableRef}>
        <FestiveAvatarModel
          profile={profile}
          woolMap={woolSet.map}
          woolBumpMap={woolSet.bumpMap}
          scarfStripeMap={scarfStripeTex}
          previewTurntable
        />

        {/* Miniature snowy gingerbread-wood pedestal under boots */}
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.68, 0.72, 0.04, 24]} />
          <meshStandardMaterial color={PALETTE.snow} roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.075, 0]}>
          <cylinderGeometry args={[0.72, 0.76, 0.08, 24]} />
          <meshStandardMaterial color={PALETTE.darkCocoa} roughness={0.62} />
        </mesh>
      </group>
    </>
  );
}

export function AvatarPreviewCanvas({ profile }: { profile: PlayerProfile }) {
  const yawOffsetRef = useRef(0.18);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);

  return (
    <div
      className="relative h-full w-full cursor-grab select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        isDraggingRef.current = true;
        lastXRef.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!isDraggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawOffsetRef.current += dx * 0.014;
      }}
      onPointerUp={(e) => {
        isDraggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 1.25]}
        gl={{ antialias: true, alpha: true, stencil: false, powerPreference: 'default' }}
        camera={{ position: [0, 0.16, 3.85], fov: 38 }}
        className="h-full w-full"
      >
        <PreviewScene
          profile={profile}
          yawOffsetRef={yawOffsetRef}
          isDraggingRef={isDraggingRef}
        />
      </Canvas>
    </div>
  );
}
