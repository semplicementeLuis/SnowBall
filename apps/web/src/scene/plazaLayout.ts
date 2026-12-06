import { GLOBE_RADIUS } from '@snowglobe/shared';

export const PLAYER_RADIUS = 0.45;
export const PLAYER_EYE_HEIGHT = 1.42;

export const PLAYER_SPAWN = {
  x: 0,
  z: 12.4,
  yaw: 0,
} as const;

export const FENCE_RADIUS = GLOBE_RADIUS - 1.15; // 18.85 (hugs inner snow rim cleanly)
export const FENCE_ENTRANCE_HALF_WIDTH = 2.85;

export const TRADINGVIEW_BILLBOARD = {
  x: 0,
  z: -11.4,
  halfW: 4.7,
  halfD: 0.75,
  rotY: 0,
} as const;

export const GRAND_TREE = {
  x: -7.6,
  z: -8.4,
  radius: 2.65,
} as const;

export const COCOA_KIOSK = {
  x: 7.6,
  z: -8.4,
  halfW: 1.65,
  halfD: 1.35,
  rotY: Math.atan2(-7.6, 8.4),
} as const;

export const WELCOME_ARCH = {
  z: 14.6,
  pillarOffsetX: 2.55,
  pillarRadius: 0.28,
} as const;

export const PREDICTION_PADS = {
  long: { x: -2.2, z: -6.4, radius: 1.22 },
  short: { x: 2.2, z: -6.4, radius: 1.22 },
} as const;

export const TARGET_STAND = {
  x: 5.2,
  z: 1.2,
  rotY: -Math.PI * 0.65,
  radius: 0.62,
} as const;

import type { CottageVariant } from './GingerbreadHouse';

export interface CottagePlacement {
  pos: [number, number, number];
  rotY: number;
  scale: number;
  variant: CottageVariant;
  halfW: number;
  halfD: number;
}

export const COTTAGES: readonly CottagePlacement[] = [
  // NW: Grand 2-Story Chalet with Clock Tower
  {
    pos: [-11.8, 0, -4.4],
    rotY: Math.atan2(11.8, 4.4) - 0.12,
    scale: 0.96,
    variant: 'tower',
    halfW: 2.35,
    halfD: 1.75,
  },
  // W: L-Shaped Courtyard Cottage
  {
    pos: [-11.4, 0, 4.6],
    rotY: Math.atan2(11.4, -4.6) + 0.15,
    scale: 0.96,
    variant: 'lshape',
    halfW: 1.95,
    halfD: 2.15,
  },
  // SW: Tiny Storybook Elf Cottage near entrance
  {
    pos: [-7.2, 0, 10.6],
    rotY: Math.atan2(7.2, -10.6) - 0.1,
    scale: 1.0,
    variant: 'tiny',
    halfW: 1.3,
    halfD: 1.25,
  },
  // NE: Wide Alpine Bakery near Cocoa Kiosk
  {
    pos: [11.6, 0, -3.2],
    rotY: Math.atan2(-11.6, 3.2) + 0.14,
    scale: 0.95,
    variant: 'wide',
    halfW: 2.45,
    halfD: 1.4,
  },
  // E: 2-Story Blue Mansard House with Veranda
  {
    pos: [12.0, 0, 5.2],
    rotY: Math.atan2(-12.0, -5.2) - 0.12,
    scale: 0.95,
    variant: 'mansard',
    halfW: 2.0,
    halfD: 1.8,
  },
  // SE: Asymmetric Elf Workshop
  {
    pos: [6.9, 0, 10.4],
    rotY: Math.atan2(-6.9, -10.4) + 0.18,
    scale: 0.98,
    variant: 'workshop',
    halfW: 2.15,
    halfD: 1.55,
  },
];

export interface BenchPlacement {
  pos: [number, number, number];
  rotY: number;
}

export const BENCHES: readonly BenchPlacement[] = [
  { pos: [-5.6, 0, 5.4], rotY: Math.atan2(5.6, -5.4) + 0.12 },
  { pos: [4.8, 0, 4.9], rotY: Math.atan2(-4.8, -4.9) - 0.15 },
  { pos: [-7.6, 0, -1.2], rotY: Math.atan2(7.6, 1.2) },
  { pos: [7.1, 0, -2.1], rotY: Math.atan2(-7.1, 2.1) + 0.1 },
];

export const LAMP_POSITIONS: ReadonlyArray<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [-3.8, 0, 7.6], rotY: Math.atan2(3.8, -7.6) - Math.PI / 2 },
  { pos: [3.8, 0, 7.6], rotY: Math.atan2(-3.8, -7.6) - Math.PI / 2 },
  { pos: [-8.2, 0, 2.5], rotY: Math.atan2(8.2, -2.5) - Math.PI / 2 },
  { pos: [8.2, 0, 2.5], rotY: Math.atan2(-8.2, -2.5) - Math.PI / 2 },
  { pos: [-8.2, 0, -3.8], rotY: Math.atan2(8.2, 3.8) - Math.PI / 2 },
  { pos: [8.2, 0, -3.8], rotY: Math.atan2(-8.2, 3.8) - Math.PI / 2 },
  { pos: [-4.4, 0, -8.8], rotY: Math.atan2(4.4, 8.8) - Math.PI / 2 },
  { pos: [4.4, 0, -8.8], rotY: Math.atan2(-4.4, 8.8) - Math.PI / 2 },
];

export type SnowmanHat = 'santa' | 'tophat' | 'beanie';

export interface SnowmanPlacement {
  pos: [number, number, number];
  rotY: number;
  scarfColor: string;
  hat: SnowmanHat;
  phase: number;
}

export const SNOWMEN: readonly SnowmanPlacement[] = [
  { pos: [-4.2, 0, 11.2], rotY: 0.9, scarfColor: '#e53935', hat: 'santa', phase: 0 },
  { pos: [6.4, 0, -5.8], rotY: -0.75, scarfColor: '#1982c4', hat: 'tophat', phase: 1.8 },
  { pos: [-7.2, 0, -4.6], rotY: 0.85, scarfColor: '#2e8b4e', hat: 'beanie', phase: 3.6 },
];

export const MINI_PINES: ReadonlyArray<{ pos: [number, number, number]; scale: number }> = [
  // Behind Giant TradingView Billboard
  { pos: [-5.8, 0, -14.8], scale: 0.95 },
  { pos: [-3.0, 0, -15.6], scale: 1.05 },
  { pos: [0.0, 0, -16.0], scale: 1.1 },
  { pos: [3.0, 0, -15.6], scale: 1.05 },
  { pos: [5.8, 0, -14.8], scale: 0.95 },
  // Outer perimeter accents
  { pos: [-11.5, 0, -11.2], scale: 0.92 },
  { pos: [11.5, 0, -11.2], scale: 0.92 },
  { pos: [-15.2, 0, -8.5], scale: 0.85 },
  { pos: [15.2, 0, -8.5], scale: 0.85 },
  { pos: [-13.4, 0, 9.6], scale: 0.84 },
];

export const GIANT_CANDY_CANES: ReadonlyArray<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [-3.6, 0, 15.8], rotY: 0.3 },
  { pos: [3.6, 0, 15.8], rotY: Math.PI - 0.3 },
  { pos: [-15.0, 0, 2.4], rotY: 0.2 },
  { pos: [15.0, 0, 2.4], rotY: Math.PI - 0.2 },
  { pos: [-9.8, 0, -10.8], rotY: 0.7 },
  { pos: [9.8, 0, -10.8], rotY: Math.PI - 0.7 },
];

export interface VillageBillboardPlacement {
  slotId: number;
  label: string;
  pos: [number, number, number];
  rotY: number;
}

// Integrated Alpine timber & gold shopfront signs mounted near the Kiosk & Hero Cottages (Slots 2-4)
export const SHOPFRONT_SIGNS: readonly VillageBillboardPlacement[] = [
  { slotId: 2, label: 'COCOA KIOSK SIGN', pos: [6.05, 2.35, -7.05], rotY: Math.atan2(-6.05, 7.05) },
  { slotId: 3, label: 'CHALET GALLERY', pos: [-9.65, 2.45, -3.55], rotY: Math.atan2(9.65, 3.55) },
  { slotId: 4, label: 'ALPINE BAKERY', pos: [9.55, 2.35, -2.55], rotY: Math.atan2(-9.55, 2.55) },
];

// Single refined Alpine Welcome Totem flanking the South Entrance Avenue (Slot 6)
export const SOUTH_WELCOME_TOTEM: VillageBillboardPlacement = {
  slotId: 6,
  label: 'ENTRANCE TOTEM',
  pos: [-2.75, 0, 10.6],
  rotY: 0.32,
};

// Backwards-compatible export for any legacy reference
export const VILLAGE_BILLBOARDS: readonly VillageBillboardPlacement[] = [SOUTH_WELCOME_TOTEM];

export const HOLLY_BUSHES: ReadonlyArray<{ pos: [number, number, number]; scale: number; rotY: number }> = [
  { pos: [-3.4, 0, 13.8], scale: 1.05, rotY: 0.4 },
  { pos: [3.4, 0, 13.8], scale: 1.0, rotY: -0.6 },
  { pos: [-6.4, 0, 6.2], scale: 0.9, rotY: 1.1 },
  { pos: [6.2, 0, 5.8], scale: 0.95, rotY: 2.2 },
  { pos: [-8.6, 0, -1.8], scale: 1.0, rotY: 0.8 },
  { pos: [8.4, 0, -2.5], scale: 0.92, rotY: -1.3 },
  { pos: [-5.6, 0, -10.8], scale: 1.1, rotY: 0.2 },
  { pos: [5.6, 0, -10.8], scale: 1.05, rotY: 1.7 },
  { pos: [-14.2, 0, -5.6], scale: 1.15, rotY: 0.9 },
  { pos: [14.2, 0, -5.2], scale: 1.1, rotY: -0.5 },
  { pos: [-13.8, 0, 7.2], scale: 1.0, rotY: 2.5 },
  { pos: [13.8, 0, 7.4], scale: 1.05, rotY: -2.1 },
];

export const CANDY_CLUSTERS: ReadonlyArray<{ pos: [number, number, number]; scale: number; rotY: number }> = [
  { pos: [-4.6, 0, 8.6], scale: 0.95, rotY: 0.5 },
  { pos: [4.6, 0, 8.4], scale: 0.92, rotY: -0.8 },
  { pos: [-9.2, 0, -4.8], scale: 1.0, rotY: 1.2 },
  { pos: [9.0, 0, -4.6], scale: 0.96, rotY: -1.1 },
  { pos: [-9.4, 0, 4.8], scale: 0.9, rotY: 0.3 },
  { pos: [9.4, 0, 4.6], scale: 0.95, rotY: 2.4 },
];

export const SNOW_LANTERNS: ReadonlyArray<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [-1.85, 0, 9.2], rotY: 0.2 },
  { pos: [1.85, 0, 9.2], rotY: -0.2 },
  { pos: [-1.85, 0, 12.6], rotY: 0.4 },
  { pos: [1.85, 0, 12.6], rotY: -0.4 },
  { pos: [-3.8, 0, -10.2], rotY: 0.1 },
  { pos: [3.8, 0, -10.2], rotY: -0.1 },
];

export interface StringLightSpan {
  start: [number, number, number];
  end: [number, number, number];
  sag: number;
  bulbs: number;
}

function cottageLocalToWorld(
  cottage: CottagePlacement,
  lx: number,
  ly: number,
  lz: number,
): [number, number, number] {
  const cos = Math.cos(cottage.rotY);
  const sin = Math.sin(cottage.rotY);
  const sx = lx * cottage.scale;
  const sy = ly * cottage.scale;
  const sz = lz * cottage.scale;
  return [
    cottage.pos[0] + sx * cos + sz * sin,
    cottage.pos[1] + sy,
    cottage.pos[2] - sx * sin + sz * cos,
  ];
}

const nwFront = cottageLocalToWorld(COTTAGES[0]!, -1.78, 2.45, 1.45);
const nwBack = cottageLocalToWorld(COTTAGES[0]!, -1.78, 2.45, -1.45);
const wsNorthFront = cottageLocalToWorld(COTTAGES[1]!, 1.78, 2.45, 1.45);
const wsNorthBack = cottageLocalToWorld(COTTAGES[1]!, 1.78, 2.45, -1.45);
const wsSouthFront = cottageLocalToWorld(COTTAGES[1]!, -1.78, 2.45, 1.45);
const swNorthFront = cottageLocalToWorld(COTTAGES[2]!, 1.78, 2.45, 1.45);

const neFront = cottageLocalToWorld(COTTAGES[3]!, 1.78, 2.45, 1.45);
const neBack = cottageLocalToWorld(COTTAGES[3]!, 1.78, 2.45, -1.45);
const esNorthFront = cottageLocalToWorld(COTTAGES[4]!, -1.78, 2.45, 1.45);
const esNorthBack = cottageLocalToWorld(COTTAGES[4]!, -1.78, 2.45, -1.45);
const esSouthFront = cottageLocalToWorld(COTTAGES[4]!, 1.78, 2.45, 1.45);
const seNorthFront = cottageLocalToWorld(COTTAGES[5]!, -1.78, 2.45, 1.45);

const lampAnchor = (idx: number): [number, number, number] => {
  const lamp = LAMP_POSITIONS[idx]!;
  return [lamp.pos[0], 2.55, lamp.pos[2]];
};

export const STRING_LIGHT_SPANS: readonly StringLightSpan[] = [
  // West Alley overhead lights (anchored directly to NW & WS facing eaves)
  { start: nwFront, end: wsNorthFront, sag: 0.42, bulbs: 9 },
  { start: nwBack, end: wsNorthBack, sag: 0.42, bulbs: 9 },
  { start: nwFront, end: wsNorthBack, sag: 0.46, bulbs: 9 },
  { start: nwBack, end: wsNorthFront, sag: 0.46, bulbs: 9 },
  // East Alley overhead lights (anchored directly to NE & ES facing eaves)
  { start: neFront, end: esNorthFront, sag: 0.42, bulbs: 9 },
  { start: neBack, end: esNorthBack, sag: 0.42, bulbs: 9 },
  { start: neFront, end: esNorthBack, sag: 0.46, bulbs: 9 },
  { start: neBack, end: esNorthFront, sag: 0.46, bulbs: 9 },
  // SW & SE Diagonal Alleys
  { start: wsSouthFront, end: swNorthFront, sag: 0.36, bulbs: 7 },
  { start: esSouthFront, end: seNorthFront, sag: 0.36, bulbs: 7 },
  // Central Piazza lamppost garlands (anchored cleanly to lamppost necks)
  { start: lampAnchor(0), end: lampAnchor(2), sag: 0.48, bulbs: 9 },
  { start: lampAnchor(2), end: lampAnchor(4), sag: 0.48, bulbs: 9 },
  { start: lampAnchor(4), end: lampAnchor(6), sag: 0.48, bulbs: 9 },
  { start: lampAnchor(1), end: lampAnchor(3), sag: 0.48, bulbs: 9 },
  { start: lampAnchor(3), end: lampAnchor(5), sag: 0.48, bulbs: 9 },
  { start: lampAnchor(5), end: lampAnchor(7), sag: 0.48, bulbs: 9 },
  // South Welcome Arch span (anchored to pillar tops)
  {
    start: [-WELCOME_ARCH.pillarOffsetX, 3.68, WELCOME_ARCH.z],
    end: [WELCOME_ARCH.pillarOffsetX, 3.68, WELCOME_ARCH.z],
    sag: 0.3,
    bulbs: 9,
  },
];

interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

interface ObbCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
}

const FENCE_ENTRANCE_POST_Z = Math.sqrt(
  FENCE_RADIUS * FENCE_RADIUS - FENCE_ENTRANCE_HALF_WIDTH * FENCE_ENTRANCE_HALF_WIDTH,
);

const CIRCLE_COLLIDERS: CircleCollider[] = [
  { x: GRAND_TREE.x, z: GRAND_TREE.z, radius: GRAND_TREE.radius },
  { x: TARGET_STAND.x, z: TARGET_STAND.z, radius: TARGET_STAND.radius },
  { x: -WELCOME_ARCH.pillarOffsetX, z: WELCOME_ARCH.z, radius: WELCOME_ARCH.pillarRadius },
  { x: WELCOME_ARCH.pillarOffsetX, z: WELCOME_ARCH.z, radius: WELCOME_ARCH.pillarRadius },
  ...LAMP_POSITIONS.map((l) => ({ x: l.pos[0], z: l.pos[2], radius: 0.34 })),
  ...MINI_PINES.map((p) => ({ x: p.pos[0], z: p.pos[2], radius: 0.72 * p.scale })),
  ...GIANT_CANDY_CANES.map((c) => ({ x: c.pos[0], z: c.pos[2], radius: 0.26 })),
  // Biscuit fence entrance end-posts
  { x: -FENCE_ENTRANCE_HALF_WIDTH, z: FENCE_ENTRANCE_POST_Z, radius: 0.32 },
  { x: FENCE_ENTRANCE_HALF_WIDTH, z: FENCE_ENTRANCE_POST_Z, radius: 0.32 },
];

const OBB_COLLIDERS: ObbCollider[] = [
  {
    x: TRADINGVIEW_BILLBOARD.x,
    z: TRADINGVIEW_BILLBOARD.z,
    halfW: TRADINGVIEW_BILLBOARD.halfW,
    halfD: TRADINGVIEW_BILLBOARD.halfD,
    cos: Math.cos(TRADINGVIEW_BILLBOARD.rotY),
    sin: Math.sin(TRADINGVIEW_BILLBOARD.rotY),
  },
  {
    x: COCOA_KIOSK.x,
    z: COCOA_KIOSK.z,
    halfW: COCOA_KIOSK.halfW,
    halfD: COCOA_KIOSK.halfD,
    cos: Math.cos(COCOA_KIOSK.rotY),
    sin: Math.sin(COCOA_KIOSK.rotY),
  },
  ...COTTAGES.map((c) => ({
    x: c.pos[0],
    z: c.pos[2],
    halfW: c.halfW * c.scale,
    halfD: c.halfD * c.scale,
    cos: Math.cos(c.rotY),
    sin: Math.sin(c.rotY),
  })),
  ...BENCHES.map((b) => ({
    x: b.pos[0],
    z: b.pos[2],
    halfW: 0.95,
    halfD: 0.4,
    cos: Math.cos(b.rotY),
    sin: Math.sin(b.rotY),
  })),
];

function pushOutCircle(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  minDist: number,
): [number, number] {
  const dx = px - cx;
  const dz = pz - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) {
    return [px, pz];
  }
  if (distSq < 1e-8) {
    return [cx, cz + minDist];
  }
  const dist = Math.sqrt(distSq);
  const scale = minDist / dist;
  return [cx + dx * scale, cz + dz * scale];
}

function pushOutObb(
  px: number,
  pz: number,
  box: ObbCollider,
  playerRadius: number,
): [number, number] {
  const dx = px - box.x;
  const dz = pz - box.z;

  // World -> local box coordinates (inverse of Y-axis rotation)
  let lx = dx * box.cos - dz * box.sin;
  let lz = dx * box.sin + dz * box.cos;

  const clampedX = Math.max(-box.halfW, Math.min(box.halfW, lx));
  const clampedZ = Math.max(-box.halfD, Math.min(box.halfD, lz));

  const diffX = lx - clampedX;
  const diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= playerRadius * playerRadius) {
    return [px, pz];
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = playerRadius - dist;
    lx += (diffX / dist) * push;
    lz += (diffZ / dist) * push;
  } else {
    const penLeft = lx + box.halfW;
    const penRight = box.halfW - lx;
    const penBack = lz + box.halfD;
    const penFront = box.halfD - lz;
    const minPen = Math.min(penLeft, penRight, penBack, penFront);

    if (minPen === penLeft) {
      lx = -box.halfW - playerRadius;
    } else if (minPen === penRight) {
      lx = box.halfW + playerRadius;
    } else if (minPen === penBack) {
      lz = -box.halfD - playerRadius;
    } else {
      lz = box.halfD + playerRadius;
    }
  }

  // Local -> world coordinates
  const worldX = box.x + lx * box.cos + lz * box.sin;
  const worldZ = box.z - lx * box.sin + lz * box.cos;
  return [worldX, worldZ];
}

/**
 * Resolves 2D XZ player collisions against all snowglobe village props,
 * alleys, the biscuit perimeter fence (with front entrance gap), and the glass dome.
 */
export function resolvePlayerCollision(
  x: number,
  z: number,
  playerRadius = PLAYER_RADIUS,
): { x: number; z: number } {
  let px = x;
  let pz = z;

  const fenceMaxR = FENCE_RADIUS - playerRadius - 0.12;
  const glassMaxR = GLOBE_RADIUS - 1.15;
  const corridorHalfW = FENCE_ENTRANCE_HALF_WIDTH - playerRadius - 0.1;

  for (let iter = 0; iter < 3; iter++) {
    for (const circle of CIRCLE_COLLIDERS) {
      [px, pz] = pushOutCircle(px, pz, circle.x, circle.z, circle.radius + playerRadius);
    }

    for (const obb of OBB_COLLIDERS) {
      [px, pz] = pushOutObb(px, pz, obb, playerRadius);
    }

    // Outer snowglobe glass / biscuit fence boundary
    const r = Math.hypot(px, pz);
    if (pz > 0 && Math.abs(px) < corridorHalfW) {
      if (r > glassMaxR) {
        const s = glassMaxR / r;
        px *= s;
        pz *= s;
      }
    } else if (r > fenceMaxR) {
      if (pz > 0 && Math.abs(px) < FENCE_ENTRANCE_HALF_WIDTH) {
        const dRing = r - fenceMaxR;
        const dCorridor = Math.abs(px) - corridorHalfW;
        if (dCorridor < dRing) {
          px = (px >= 0 ? 1 : -1) * corridorHalfW;
        } else {
          const s = fenceMaxR / r;
          px *= s;
          pz *= s;
        }
      } else {
        const s = fenceMaxR / r;
        px *= s;
        pz *= s;
      }
    }
  }

  return { x: px, z: pz };
}
