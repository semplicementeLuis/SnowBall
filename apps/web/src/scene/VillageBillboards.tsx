import { useFrame } from '@react-three/fiber';
import type { BillboardSlot } from '@snowglobe/shared';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PALETTE } from './palette';
import {
  SHOPFRONT_SIGNS,
  SOUTH_WELCOME_TOTEM,
  type VillageBillboardPlacement,
} from './plazaLayout';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) return lines;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

type AdStyle = 'chalet' | 'sky-banner' | 'totem';

function drawCreativeAdCanvas(
  canvas: HTMLCanvasElement,
  slotId: number,
  slotLabel: string,
  slot: BillboardSlot | undefined,
  style: AdStyle,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const isActive = slot?.status === 'active';

  // Styled background matching each creative format
  if (style === 'sky-banner') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#7c1322');
    g.addColorStop(0.5, '#9d1b2d');
    g.addColorStop(1, '#6c101d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'chalet') {
    ctx.fillStyle = isActive ? '#241812' : '#2a1d16';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = isActive ? '#1b2336' : '#20293e';
    ctx.fillRect(0, 0, w, h);
  }

  // Brushed-gold inner frame border
  ctx.save();
  ctx.strokeStyle = isActive ? '#ffca3a' : 'rgba(255, 202, 58, 0.72)';
  ctx.lineWidth = style === 'sky-banner' ? 8 : 5;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 16);
  ctx.stroke();
  ctx.restore();

  // Top badge
  const pillW = style === 'sky-banner' ? 320 : 260;
  const pillH = style === 'sky-banner' ? 38 : 32;
  ctx.fillStyle = isActive ? '#ffca3a' : '#226b44';
  ctx.beginPath();
  ctx.roundRect(w / 2 - pillW / 2, 24, pillW, pillH, 18);
  ctx.fill();

  ctx.fillStyle = isActive ? '#2b160a' : '#fff8ec';
  ctx.font = `bold ${style === 'sky-banner' ? 18 : 15}px Fredoka, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badgeLabel = isActive
    ? `★ SLOT #${slotId} • ${slotLabel}`
    : `SLOT #${slotId} • ${slotLabel}`;
  ctx.fillText(badgeLabel, w / 2, 24 + pillH / 2);

  if (isActive && slot) {
    ctx.fillStyle = '#fff9ee';
    ctx.font = `900 ${style === 'sky-banner' ? 44 : 34}px Fredoka, system-ui, sans-serif`;
    const titleLines = wrapCanvasText(ctx, slot.title || 'Sponsored Spot', w - 76, 2);
    if (titleLines.length === 1) {
      ctx.fillText(titleLines[0] ?? '', w / 2, h * 0.46);
    } else {
      ctx.fillText(titleLines[0] ?? '', w / 2, h * 0.39);
      ctx.fillText(titleLines[1] ?? '', w / 2, h * 0.54);
    }

    if (slot.tagline) {
      ctx.fillStyle = '#fde6b0';
      ctx.font = `bold ${style === 'sky-banner' ? 22 : 18}px Nunito, system-ui, sans-serif`;
      const tagLines = wrapCanvasText(ctx, slot.tagline, w - 80, 1);
      ctx.fillText(tagLines[0] ?? '', w / 2, h * 0.7);
    }

    ctx.fillStyle = '#ffca3a';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 120, h - 54, 240, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#2b160a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('CLICK FOR DETAILS →', w / 2, h - 39);
  } else {
    ctx.fillStyle = '#fff8eb';
    ctx.font = `900 ${style === 'sky-banner' ? 40 : 30}px Fredoka, system-ui, sans-serif`;
    ctx.fillText(
      style === 'sky-banner' ? 'FLY YOUR BRAND OVER THE PLAZA' : 'YOUR BRAND HERE',
      w / 2,
      h * 0.43,
    );

    ctx.fillStyle = '#fde6b0';
    ctx.font = `bold ${style === 'sky-banner' ? 20 : 16}px Nunito, system-ui, sans-serif`;
    ctx.fillText('AVAILABLE • $19 / 24h • $45 / 72h', w / 2, h * 0.62);

    ctx.fillStyle = '#e03131';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 125, h - 58, 250, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Fredoka, system-ui, sans-serif';
    ctx.fillText('CLICK TO CLAIM →', w / 2, h - 41);
  }
}

/**
 * Slots #2, #3, #4: Integrated Alpine Timber & Gold Shopfront Signboards
 * mounted beside the Cocoa Kiosk & hero chalets (no ground clutter).
 */
function ShopfrontSignboard({
  placement,
  slot,
  onSelect,
}: {
  placement: VillageBillboardPlacement;
  slot: BillboardSlot | undefined;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 300;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    drawCreativeAdCanvas(canvas, placement.slotId, placement.label, slot, 'chalet');
    texture.needsUpdate = true;
  }, [canvas, placement.slotId, placement.label, slot, texture]);

  useEffect(() => {
    const g = groupRef.current;
    if (g) {
      g.updateMatrix();
      g.matrixAutoUpdate = false;
    }
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group ref={groupRef} position={placement.pos} rotation={[0, placement.rotY, 0]}>
      {/* Dark Alpine oak backing plaque */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.12, 1.32, 0.14]} />
        <meshStandardMaterial color="#3b2213" roughness={0.65} />
      </mesh>
      {/* Brushed-gold mitered frame border */}
      <mesh position={[0, 0.64, 0.04]}>
        <boxGeometry args={[2.16, 0.07, 0.1]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.62} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.64, 0.04]}>
        <boxGeometry args={[2.16, 0.07, 0.1]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.62} roughness={0.28} />
      </mesh>
      {/* Small snow-dusted wooden canopy hood */}
      <mesh position={[0, 0.76, 0.08]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[2.28, 0.08, 0.42]} />
        <meshStandardMaterial color="#4a2b18" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.81, 0.09]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[2.22, 0.06, 0.36]} />
        <meshStandardMaterial color="#f4f8ff" roughness={0.6} />
      </mesh>
      {/* Warm brass gallery lamp bar */}
      <mesh position={[0, 0.68, 0.22]}>
        <boxGeometry args={[0.72, 0.05, 0.07]} />
        <meshBasicMaterial color="#ffe49e" toneMapped={false} />
      </mesh>
      {/* Clickable Display Face */}
      <mesh
        position={[0, 0, 0.082]}
        onClick={(e) => {
          if (document.pointerLockElement) return;
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={() => {
          if (!document.pointerLockElement) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <planeGeometry args={[1.94, 1.14]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.26}
          roughness={0.42}
        />
      </mesh>
    </group>
  );
}

/**
 * Slot #5: Festive Holiday Airship cruising high inside the snowglobe dome,
 * towing a glowing clickable dual-sided sky banner!
 */
function HolidaySkyAirship({
  slot,
  onSelect,
}: {
  slot: BillboardSlot | undefined;
  onSelect: () => void;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const propRef = useRef<THREE.Mesh>(null);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 256;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    drawCreativeAdCanvas(canvas, 5, 'SKY AIRSHIP BANNER', slot, 'sky-banner');
    texture.needsUpdate = true;
  }, [canvas, slot, texture]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame((state, delta) => {
    const rig = rigRef.current;
    if (rig) {
      const t = state.clock.elapsedTime;
      const orbitAngle = t * 0.12;
      const orbitR = 11.2;
      rig.position.set(
        Math.cos(orbitAngle) * orbitR,
        10.6 + Math.sin(t * 0.85) * 0.35,
        Math.sin(orbitAngle) * orbitR,
      );
      // Tangent heading along counter-clockwise/clockwise flight path (+Z forward)
      rig.rotation.y = -orbitAngle;
      rig.rotation.z = Math.sin(t * 0.9) * 0.04;
    }
    if (propRef.current) {
      propRef.current.rotation.z += Math.min(delta, 0.05) * 18;
    }
  });

  return (
    <group ref={rigRef} position={[11.2, 10.6, 0]}>
      {/* Crimson & Gold Festive Blimp Hull (aligned along Z axis, nose at +Z) */}
      <mesh scale={[0.92, 0.96, 2.25]}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#b91c2c" roughness={0.34} metalness={0.12} />
      </mesh>
      {/* Brushed-gold equatorial trim rings */}
      <mesh position={[0, 0, 0.55]}>
        <torusGeometry args={[0.9, 0.045, 8, 24]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.7} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0, -0.55]}>
        <torusGeometry args={[0.9, 0.045, 8, 24]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.7} roughness={0.24} />
      </mesh>
      {/* Golden Nose Cap */}
      <mesh position={[0, 0, 2.28]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.24, 0.36, 12]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.72} roughness={0.22} />
      </mesh>
      {/* Tail Fins */}
      <mesh position={[0, 0.62, -1.75]}>
        <boxGeometry args={[0.06, 0.72, 0.9]} />
        <meshStandardMaterial color="#e09f24" roughness={0.38} metalness={0.4} />
      </mesh>
      <mesh position={[0, -0.56, -1.75]}>
        <boxGeometry args={[0.06, 0.62, 0.85]} />
        <meshStandardMaterial color="#e09f24" roughness={0.38} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0, -1.75]}>
        <boxGeometry args={[1.45, 0.06, 0.85]} />
        <meshStandardMaterial color="#e09f24" roughness={0.38} metalness={0.4} />
      </mesh>

      {/* Cozy Wooden Gondola Cabin with Warm Glowing Windows */}
      <mesh position={[0, -1.12, 0.1]}>
        <boxGeometry args={[0.52, 0.42, 1.35]} />
        <meshStandardMaterial color="#4a2b18" roughness={0.62} />
      </mesh>
      <mesh position={[0, -1.08, 0.1]}>
        <boxGeometry args={[0.55, 0.16, 1.02]} />
        <meshBasicMaterial color="#ffe49e" toneMapped={false} />
      </mesh>
      {/* Spinning Rear Brass Propeller */}
      <mesh ref={propRef} position={[0, -1.12, -0.66]}>
        <boxGeometry args={[0.62, 0.09, 0.04]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.7} roughness={0.25} />
      </mesh>

      {/* Tow Cables trailing behind the airship (-Z) */}
      <mesh position={[0, 0.25, -3.0]} rotation={[Math.PI / 2 - 0.14, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.85, 6]} />
        <meshStandardMaterial color={PALETTE.gold} />
      </mesh>
      <mesh position={[0, -0.25, -3.0]} rotation={[Math.PI / 2 + 0.14, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.85, 6]} />
        <meshStandardMaterial color={PALETTE.gold} />
      </mesh>

      {/* Dual-Sided Glowing Clickable Sky Banner (towed at z = -6.0) */}
      <group position={[0, 0, -6.0]}>
        {/* Leading vertical spreader bar */}
        <mesh position={[0, 0, 2.2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.65, 8]} />
          <meshStandardMaterial color={PALETTE.gold} metalness={0.65} roughness={0.28} />
        </mesh>
        {/* Right-facing banner side (visible from plaza center!) */}
        <mesh
          position={[0.02, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          onClick={(e) => {
            if (document.pointerLockElement) return;
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={() => {
            if (!document.pointerLockElement) document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <planeGeometry args={[4.4, 1.5]} />
          <meshStandardMaterial
            map={texture}
            emissiveMap={texture}
            emissive="#ffffff"
            emissiveIntensity={0.48}
            roughness={0.4}
          />
        </mesh>
        {/* Left-facing banner side (visible from outer promenade!) */}
        <mesh
          position={[-0.02, 0, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          onClick={(e) => {
            if (document.pointerLockElement) return;
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={() => {
            if (!document.pointerLockElement) document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <planeGeometry args={[4.4, 1.5]} />
          <meshStandardMaterial
            map={texture}
            emissiveMap={texture}
            emissive="#ffffff"
            emissiveIntensity={0.48}
            roughness={0.4}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Slot #6: Single refined Alpine Chalet Welcome Totem flanking the South Entrance Avenue.
 */
function SouthWelcomeTotem({
  slot,
  onSelect,
}: {
  slot: BillboardSlot | undefined;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    drawCreativeAdCanvas(canvas, SOUTH_WELCOME_TOTEM.slotId, SOUTH_WELCOME_TOTEM.label, slot, 'totem');
    texture.needsUpdate = true;
  }, [canvas, slot, texture]);

  useEffect(() => {
    const g = groupRef.current;
    if (g) {
      g.updateMatrix();
      g.matrixAutoUpdate = false;
    }
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group
      ref={groupRef}
      position={SOUTH_WELCOME_TOTEM.pos}
      rotation={[0, SOUTH_WELCOME_TOTEM.rotY, 0]}
    >
      {/* Carved Alpine Stone Base Plinth */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.25, 0.48, 0.56]} />
        <meshStandardMaterial color="#8a796a" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.5, 0]} receiveShadow>
        <boxGeometry args={[2.32, 0.08, 0.62]} />
        <meshStandardMaterial color="#f4f8ff" roughness={0.62} />
      </mesh>

      {/* Twin Dark-Oak Side Posts with Gold Collars */}
      {[-0.96, 0.96].map((px) => (
        <group key={px} position={[px, 0, 0]}>
          <mesh position={[0, 1.56, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.18, 2.2, 0.18]} />
            <meshStandardMaterial color="#3b2213" roughness={0.65} />
          </mesh>
          <mesh position={[0, 2.48, 0]}>
            <boxGeometry args={[0.22, 0.07, 0.22]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.65} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Chalet Screen Frame Backing */}
      <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.92, 1.28, 0.14]} />
        <meshStandardMaterial color="#4a2b18" roughness={0.65} />
      </mesh>

      {/* Pitched Alpine Slate + Snow Mini-Roof */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.62, 2.74, 0]}
          rotation={[0, 0, side * -0.34]}
        >
          <mesh castShadow>
            <boxGeometry args={[1.38, 0.1, 0.72]} />
            <meshStandardMaterial color="#2b2e36" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[1.42, 0.1, 0.76]} />
            <meshStandardMaterial color="#f5f9ff" roughness={0.58} />
          </mesh>
        </group>
      ))}

      {/* Warm Glowing Peak Accent Bulb */}
      <mesh position={[0, 2.66, 0.22]}>
        <sphereGeometry args={[0.07, 8, 6]} />
        <meshBasicMaterial color="#ffe49e" toneMapped={false} />
      </mesh>

      {/* Interactive Display Screen */}
      <mesh
        position={[0, 1.66, 0.082]}
        onClick={(e) => {
          if (document.pointerLockElement) return;
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={() => {
          if (!document.pointerLockElement) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <planeGeometry args={[1.76, 1.12]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.25}
          roughness={0.44}
        />
      </mesh>
    </group>
  );
}

export function VillageBillboards({
  slots,
  onSelectBillboard,
}: {
  slots: BillboardSlot[];
  onSelectBillboard: () => void;
}) {
  const slotMap = useMemo(() => {
    const map = new Map<number, BillboardSlot>();
    for (const s of slots) {
      map.set(s.slotId, s);
    }
    return map;
  }, [slots]);

  return (
    <group>
      {/* Slots #2, #3, #4: Integrated Alpine Shopfront Signboards */}
      {SHOPFRONT_SIGNS.map((placement) => (
        <ShopfrontSignboard
          key={placement.slotId}
          placement={placement}
          slot={slotMap.get(placement.slotId)}
          onSelect={onSelectBillboard}
        />
      ))}

      {/* Slot #5: Festive Holiday Sky Airship towing a glowing banner */}
      <HolidaySkyAirship
        slot={slotMap.get(5)}
        onSelect={onSelectBillboard}
      />

      {/* Slot #6: Single Alpine Welcome Totem on South Entrance Avenue */}
      <SouthWelcomeTotem
        slot={slotMap.get(SOUTH_WELCOME_TOTEM.slotId)}
        onSelect={onSelectBillboard}
      />
    </group>
  );
}
