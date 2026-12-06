import { useFrame } from '@react-three/fiber';
import type { PlayerProfile } from '@snowglobe/shared';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PALETTE } from './palette';

export interface AvatarAnimState {
  speed: number;
  isGrounded: boolean;
  isSprinting: boolean;
  hitUntilMs: number;
  throwSeq: number;
}

export function createDefaultAvatarAnimState(): AvatarAnimState {
  return {
    speed: 0,
    isGrounded: true,
    isSprinting: false,
    hitUntilMs: 0,
    throwSeq: 0,
  };
}

interface FestiveAvatarModelProps {
  profile: PlayerProfile;
  animStateRef?: MutableRefObject<AvatarAnimState>;
  woolMap?: THREE.Texture;
  woolBumpMap?: THREE.Texture;
  scarfStripeMap?: THREE.Texture;
  previewTurntable?: boolean;
}

const SKIN_TONE = '#FFE0C8';
const SKIN_BLUSH = '#FF8599';
const SKIN_NOSE = '#F29F80';
const HAIR_COLOR = '#6B3E26';
const EYE_COLOR = '#1A0E08';
const SMILE_COLOR = '#8A3B2B';
const BOOT_LEATHER = '#4A2511';
const BOOT_SOLE = '#261209';
const TROUSER_COLOR = '#35221B';
const SATCHEL_BODY = '#6B3B1E';
const SATCHEL_FLAP = '#9A5A2B';

const HAT_RIM_PUFF_ANGLES = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
const ELF_PETAL_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

function buildParkaCoatGeometry(): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.0, 0.37),
    new THREE.Vector2(0.415, 0.375),
    new THREE.Vector2(0.405, 0.46),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.345, 0.78),
    new THREE.Vector2(0.315, 0.94),
    new THREE.Vector2(0.21, 1.04),
    new THREE.Vector2(0.0, 1.055),
  ];
  const geo = new THREE.LatheGeometry(points, 20);
  geo.computeVertexNormals();
  return geo;
}

const SHARED_COAT_GEO = buildParkaCoatGeometry();

function UpgradedHat({
  hat,
  coatColor,
  woolMap,
  woolBumpMap,
}: {
  hat: PlayerProfile['hat'];
  coatColor: string;
  woolMap?: THREE.Texture;
  woolBumpMap?: THREE.Texture;
}) {
  if (hat === 'santa') {
    return (
      <group position={[0, 0.42, 0]}>
        {/* Sculpted plush fur rim puffs */}
        {HAT_RIM_PUFF_ANGLES.map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 0.32, 0.02, Math.sin(angle) * 0.32]}
           
          >
            <sphereGeometry args={[0.095, 10, 10]} />
            <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
          </mesh>
        ))}

        {/* Slouching 3-segment crimson velvet cone */}
        <mesh position={[0.02, 0.19, -0.02]} rotation={[-0.14, 0, -0.1]}>
          <cylinderGeometry args={[0.24, 0.34, 0.3, 18]} />
          <meshStandardMaterial
            color={PALETTE.cherryRed}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.04}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0.07, 0.37, -0.09]} rotation={[-0.45, 0, -0.24]}>
          <cylinderGeometry args={[0.13, 0.24, 0.28, 16]} />
          <meshStandardMaterial
            color={PALETTE.cherryRed}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.04}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0.15, 0.44, -0.21]} rotation={[-1.05, 0, -0.36]}>
          <coneGeometry args={[0.13, 0.26, 14]} />
          <meshStandardMaterial
            color={PALETTE.cherryRed}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.04}
            roughness={0.72}
          />
        </mesh>

        {/* Big hanging wool pompom */}
        <mesh position={[0.21, 0.39, -0.32]}>
          <sphereGeometry args={[0.115, 12, 12]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.78} />
        </mesh>

        {/* Pinned holly sprig */}
        <group position={[-0.24, 0.08, 0.26]} rotation={[0.2, -0.5, 0.25]}>
          <mesh position={[-0.04, 0.02, 0]} rotation={[0, 0, 0.5]} scale={[1.4, 0.65, 0.35]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color={PALETTE.pineGreen} roughness={0.5} />
          </mesh>
          <mesh position={[0.045, -0.01, 0]} rotation={[0, 0, -0.4]} scale={[1.4, 0.65, 0.35]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color={PALETTE.pineDark} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <sphereGeometry args={[0.026, 8, 8]} />
            <meshStandardMaterial color="#e63946" roughness={0.25} />
          </mesh>
          <mesh position={[-0.028, -0.022, 0.025]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshStandardMaterial color="#d62828" roughness={0.25} />
          </mesh>
        </group>
      </group>
    );
  }

  if (hat === 'elf') {
    return (
      <group>
        {/* Cute pointed elf ear tips extending outside head ears */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.405, 0.21, -0.02]}
            rotation={[0, 0, side * -1.25]}
          >
            <coneGeometry args={[0.052, 0.14, 10]} />
            <meshStandardMaterial color={SKIN_TONE} roughness={0.58} />
          </mesh>
        ))}

        <group position={[0, 0.42, 0]}>
          {/* Zig-zag red felt collar petals */}
          {ELF_PETAL_ANGLES.map((angle, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(angle) * 0.33, -0.02, Math.sin(angle) * 0.33]}
              rotation={[Math.sin(angle) * 0.35, -angle, Math.cos(angle) * -0.35]}
              scale={[1.0, 1.3, 0.45]}
            >
              <coneGeometry args={[0.095, 0.18, 6]} />
              <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.68} />
            </mesh>
          ))}

          {/* Red collar band */}
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.33, 0.068, 10, 22]} />
            <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.65} />
          </mesh>

          {/* Curved evergreen elf spire */}
          <mesh position={[0.02, 0.2, -0.02]} rotation={[-0.12, 0, -0.08]}>
            <cylinderGeometry args={[0.21, 0.32, 0.32, 18]} />
            <meshStandardMaterial
              color={PALETTE.pineGreen}
              map={woolMap}
              bumpMap={woolBumpMap}
              bumpScale={0.04}
              roughness={0.72}
            />
          </mesh>
          <mesh position={[0.07, 0.4, -0.09]} rotation={[-0.45, 0, -0.22]}>
            <coneGeometry args={[0.21, 0.36, 16]} />
            <meshStandardMaterial
              color={PALETTE.pineGreen}
              map={woolMap}
              bumpMap={woolBumpMap}
              bumpScale={0.04}
              roughness={0.72}
            />
          </mesh>

          {/* Golden jingle bell on curved tip */}
          <mesh position={[0.13, 0.51, -0.22]}>
            <sphereGeometry args={[0.085, 12, 12]} />
            <meshStandardMaterial color={PALETTE.gold} metalness={0.78} roughness={0.2} />
          </mesh>
        </group>
      </group>
    );
  }

  if (hat === 'beanie') {
    return (
      <group position={[0, 0.39, 0]}>
        {/* Chunky ribbed cream cuff */}
        <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.325, 0.082, 12, 24]} />
          <meshStandardMaterial
            color={PALETTE.icing}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.05}
            roughness={0.78}
          />
        </mesh>
        {/* Festive crimson accent stripe */}
        <mesh position={[0, 0.095, 0]} rotation={[0.04, 0, 0]}>
          <cylinderGeometry args={[0.335, 0.345, 0.06, 22]} />
          <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.68} />
        </mesh>
        {/* Knitted crown dome */}
        <mesh position={[0, 0.1, 0]}>
          <sphereGeometry args={[0.345, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial
            color={coatColor}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.05}
            roughness={0.76}
          />
        </mesh>
        {/* Fluffy top pompom */}
        <mesh position={[0, 0.47, 0]}>
          <sphereGeometry args={[0.125, 12, 12]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.8} />
        </mesh>
      </group>
    );
  }

  // Reindeer antlers with plush ears, multi-tine branches, and center holly bow
  return (
    <group position={[0, 0.36, -0.02]}>
      {/* Crimson velvet headband */}
      <mesh rotation={[0.05, 0, 0]}>
        <torusGeometry args={[0.34, 0.044, 10, 24, Math.PI]} />
        <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.55} />
      </mesh>

      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Plush reindeer ear */}
          <group position={[side * 0.31, 0.02, -0.02]} rotation={[0.1, 0, side * -0.7]}>
            <mesh scale={[0.7, 1.35, 0.45]}>
              <sphereGeometry args={[0.085, 10, 10]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0, 0.022]} scale={[0.45, 0.9, 0.3]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshStandardMaterial color="#f2c6a0" roughness={0.75} />
            </mesh>
          </group>

          {/* Sculpted multi-tine antler */}
          <group position={[side * 0.19, 0.14, 0.01]} rotation={[0.08, 0, side * -0.24]}>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.036, 0.048, 0.38, 10]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.37, 0]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
            {/* Outer tine */}
            <mesh position={[side * 0.085, 0.25, 0.02]} rotation={[0.15, 0, side * -0.78]}>
              <cylinderGeometry args={[0.026, 0.034, 0.2, 8]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
            <mesh position={[side * 0.16, 0.32, 0.035]}>
              <sphereGeometry args={[0.027, 8, 8]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
            {/* Forward brow tine */}
            <mesh position={[side * -0.02, 0.17, 0.08]} rotation={[0.75, 0, side * 0.2]}>
              <cylinderGeometry args={[0.024, 0.032, 0.16, 8]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
            <mesh position={[side * -0.035, 0.22, 0.14]}>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#7b4b2a" roughness={0.68} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Center festive gold bell */}
      <mesh position={[0, 0.17, 0.28]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color={PALETTE.gold} metalness={0.75} roughness={0.22} />
      </mesh>
    </group>
  );
}

export function FestiveAvatarModel({
  profile,
  animStateRef,
  woolMap,
  woolBumpMap,
  scarfStripeMap,
  previewTurntable = false,
}: FestiveAvatarModelProps) {
  const rootSwayRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesGroupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailLeftRef = useRef<THREE.Group>(null);
  const scarfTailRightRef = useRef<THREE.Group>(null);
  const frostOverlayRef = useRef<THREE.Group>(null);

  const walkPhaseRef = useRef(0);
  const nextBlinkAtRef = useRef(2.4);
  const blinkEndAtRef = useRef(0);
  const lastThrowSeqRef = useRef(0);
  const throwTimerRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const anim = animStateRef?.current;

    const speed = anim?.speed ?? 0;
    const isGrounded = anim?.isGrounded ?? true;
    const isMoving = speed > 0.35;

    // Advance stride phase smoothly with movement speed
    if (isMoving && isGrounded) {
      walkPhaseRef.current += dt * Math.min(15, 5.2 + speed * 1.45);
    }

    // Track new snowball throw pulse
    if (anim && anim.throwSeq !== lastThrowSeqRef.current) {
      lastThrowSeqRef.current = anim.throwSeq;
      throwTimerRef.current = 0.34;
    }
    if (throwTimerRef.current > 0) {
      throwTimerRef.current = Math.max(0, throwTimerRef.current - dt);
    }

    const strideAmp = isGrounded ? Math.min(0.68, speed * 0.11) : 0;
    const swing = Math.sin(walkPhaseRef.current) * strideAmp;
    const doubleHop = Math.abs(Math.sin(walkPhaseRef.current)) * (isMoving && isGrounded ? 0.075 : 0);

    if (rootSwayRef.current) {
      if (previewTurntable) {
        rootSwayRef.current.position.y = Math.sin(t * 2.1) * 0.015;
        rootSwayRef.current.rotation.z = Math.sin(t * 1.4) * 0.015;
      } else {
        const idleBreath = Math.sin(t * 2.3) * 0.014;
        rootSwayRef.current.position.y = doubleHop + (isMoving ? 0 : idleBreath);
        rootSwayRef.current.rotation.z = isMoving && isGrounded
          ? Math.cos(walkPhaseRef.current) * 0.05
          : 0;
      }
    }

    // Legs & Boots
    if (leftLegRef.current && rightLegRef.current) {
      if (!isGrounded) {
        leftLegRef.current.rotation.x = 0.35;
        rightLegRef.current.rotation.x = -0.28;
      } else {
        leftLegRef.current.rotation.x = swing;
        rightLegRef.current.rotation.x = -swing;
      }
    }

    // Arms & Mittens (plus joyful jump spread & snappy throw windup)
    if (leftArmRef.current && rightArmRef.current) {
      if (!isGrounded) {
        leftArmRef.current.rotation.x = -0.45;
        leftArmRef.current.rotation.z = 0.65;
        rightArmRef.current.rotation.x = -0.45;
        rightArmRef.current.rotation.z = -0.65;
      } else {
        leftArmRef.current.rotation.x = -swing * 0.85 + Math.sin(t * 2.1) * 0.04;
        leftArmRef.current.rotation.z = 0.22;

        if (throwTimerRef.current > 0) {
          const p = 1 - throwTimerRef.current / 0.34;
          const throwArc = Math.sin(p * Math.PI);
          rightArmRef.current.rotation.x = -1.75 * throwArc;
          rightArmRef.current.rotation.z = -0.18 - throwArc * 0.22;
        } else {
          rightArmRef.current.rotation.x = swing * 0.85 - Math.sin(t * 2.1) * 0.04;
          rightArmRef.current.rotation.z = -0.22;
        }
      }
    }

    // Head cozy bob & curious idle tilt
    if (headRef.current) {
      headRef.current.rotation.x = isMoving ? 0.04 + Math.sin(walkPhaseRef.current * 2) * 0.03 : Math.sin(t * 1.7) * 0.025;
      headRef.current.rotation.z = previewTurntable ? Math.sin(t * 1.2) * 0.035 : 0;
    }

    // Scarf tails flutter with stride / winter breeze
    if (scarfTailLeftRef.current && scarfTailRightRef.current) {
      const wind = isMoving ? 0.26 + Math.sin(walkPhaseRef.current * 2) * 0.14 : Math.sin(t * 2.8) * 0.06;
      scarfTailLeftRef.current.rotation.x = -0.12 - wind;
      scarfTailRightRef.current.rotation.x = -0.16 - wind * 0.85;
    }

    // Natural procedural eye blinking
    if (eyesGroupRef.current) {
      if (t >= nextBlinkAtRef.current) {
        blinkEndAtRef.current = t + 0.12;
        nextBlinkAtRef.current = t + 2.8 + (t % 2.7);
      }
      eyesGroupRef.current.scale.y = t < blinkEndAtRef.current ? 0.12 : 1;
    }

    // Snowball hit frost splash
    if (frostOverlayRef.current) {
      frostOverlayRef.current.visible = anim ? Date.now() < anim.hitUntilMs : false;
    }
  });

  return (
    <group ref={rootSwayRef}>
      {/* LEFT LEG & FUR-LINED BOOT (+X is character's left when facing +Z) */}
      <group ref={leftLegRef} position={[0.145, 0.425, 0]}>
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.1, 0.11, 0.24, 12]} />
          <meshStandardMaterial color={TROUSER_COLOR} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.275, 0]}>
          <cylinderGeometry args={[0.112, 0.124, 0.15, 14]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.62} />
        </mesh>
        {/* Fluffy white fur boot cuff */}
        <mesh position={[0, -0.195, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.115, 0.034, 10, 18]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
        </mesh>
        {/* Boot heel + sole */}
        <mesh position={[0, -0.375, 0.01]}>
          <cylinderGeometry args={[0.128, 0.134, 0.06, 14]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.405, 0.035]}>
          <boxGeometry args={[0.24, 0.04, 0.3]} />
          <meshStandardMaterial color={BOOT_SOLE} roughness={0.88} />
        </mesh>
        {/* Rounded boot toe facing +Z */}
        <mesh position={[0, -0.345, 0.095]} scale={[1.05, 0.72, 1.32]}>
          <sphereGeometry args={[0.11, 12, 10]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.58} />
        </mesh>
      </group>

      {/* RIGHT LEG & FUR-LINED BOOT (-X is character's right when facing +Z) */}
      <group ref={rightLegRef} position={[-0.145, 0.425, 0]}>
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.1, 0.11, 0.24, 12]} />
          <meshStandardMaterial color={TROUSER_COLOR} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.275, 0]}>
          <cylinderGeometry args={[0.112, 0.124, 0.15, 14]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.195, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.115, 0.034, 10, 18]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.375, 0.01]}>
          <cylinderGeometry args={[0.128, 0.134, 0.06, 14]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.405, 0.035]}>
          <boxGeometry args={[0.24, 0.04, 0.3]} />
          <meshStandardMaterial color={BOOT_SOLE} roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.345, 0.095]} scale={[1.05, 0.72, 1.32]}>
          <sphereGeometry args={[0.11, 12, 10]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.58} />
        </mesh>
      </group>

      {/* LAYERED A-LINE WINTER PARKA TORSO */}
      <mesh geometry={SHARED_COAT_GEO} castShadow receiveShadow>
        <meshStandardMaterial
          color={profile.color}
          map={woolMap}
          bumpMap={woolBumpMap}
          bumpScale={0.038}
          roughness={0.72}
        />
      </mesh>

      {/* Fluffy snow-cream shearling fur coat hem */}
      <mesh position={[0, 0.39, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.415, 0.056, 12, 26]} />
        <meshStandardMaterial color={PALETTE.icing} roughness={0.84} />
      </mesh>

      {/* Vertical fur front placket down +Z */}
      <mesh position={[0, 0.69, 0.352]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.11, 0.56, 0.05]} />
        <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
      </mesh>

      {/* Brass toggle buttons on fur placket */}
      {[0.74, 0.87].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0.372 - idx * 0.02]}>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshStandardMaterial color={PALETTE.gold} metalness={0.68} roughness={0.25} />
        </mesh>
      ))}

      {/* Dark cocoa leather waist belt + antique brass buckle */}
      <mesh position={[0, 0.59, 0]}>
        <cylinderGeometry args={[0.372, 0.38, 0.088, 24]} />
        <meshStandardMaterial color={BOOT_LEATHER} roughness={0.55} />
      </mesh>
      <group position={[0, 0.59, 0.378]}>
        <mesh>
          <boxGeometry args={[0.145, 0.115, 0.034]} />
          <meshStandardMaterial color={PALETTE.gold} metalness={0.72} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[0.082, 0.062, 0.028]} />
          <meshStandardMaterial color={BOOT_LEATHER} roughness={0.55} />
        </mesh>
      </group>

      {/* STITCHED WINTER SATCHEL BACKPACK ON BACK (-Z) */}
      <group position={[0, 0.72, -0.355]} rotation={[0.12, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.36, 0.34, 0.16]} />
          <meshStandardMaterial color={SATCHEL_BODY} roughness={0.68} />
        </mesh>
        {/* Rounded ginger leather flap */}
        <mesh position={[0, 0.09, -0.015]}>
          <boxGeometry args={[0.38, 0.15, 0.175]} />
          <meshStandardMaterial color={SATCHEL_FLAP} roughness={0.62} />
        </mesh>
        {/* Brass clasp */}
        <mesh position={[0, 0.025, -0.105]}>
          <sphereGeometry args={[0.034, 10, 10]} />
          <meshStandardMaterial color={PALETTE.gold} metalness={0.75} roughness={0.22} />
        </mesh>
        {/* Dual shoulder straps hugging torso */}
        {[-0.14, 0.14].map((x, idx) => (
          <mesh key={idx} position={[x, 0.12, 0.16]} rotation={[0.38, 0, 0]}>
            <boxGeometry args={[0.052, 0.36, 0.032]} />
            <meshStandardMaterial color={BOOT_LEATHER} roughness={0.65} />
          </mesh>
        ))}
      </group>

      {/* CHUNKY KNITTED SCARF + ARTICULATED DANGLING TAILS */}
      <group position={[0, 1.02, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25, 0.088, 12, 24]} />
          <meshStandardMaterial
            color={scarfStripeMap ? '#ffffff' : PALETTE.cherryRed}
            map={scarfStripeMap}
            bumpMap={woolBumpMap}
            bumpScale={0.05}
            roughness={0.8}
          />
        </mesh>
        {/* Front knot puff */}
        <mesh position={[0.09, -0.04, 0.25]} scale={[1.15, 0.9, 0.85]}>
          <sphereGeometry args={[0.082, 10, 10]} />
          <meshStandardMaterial
            color={scarfStripeMap ? '#ffffff' : PALETTE.cherryRed}
            map={scarfStripeMap}
            roughness={0.8}
          />
        </mesh>
        {/* Tail 1 */}
        <group ref={scarfTailLeftRef} position={[0.05, -0.08, 0.28]}>
          <mesh position={[0, -0.12, 0.02]} rotation={[-0.12, 0, 0.08]}>
            <boxGeometry args={[0.095, 0.24, 0.038]} />
            <meshStandardMaterial
              color={scarfStripeMap ? '#ffffff' : PALETTE.cherryRed}
              map={scarfStripeMap}
              roughness={0.8}
            />
          </mesh>
          <mesh position={[-0.01, -0.25, 0.03]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color={PALETTE.icing} roughness={0.85} />
          </mesh>
        </group>
        {/* Tail 2 */}
        <group ref={scarfTailRightRef} position={[0.145, -0.09, 0.24]}>
          <mesh position={[0, -0.1, 0.015]} rotation={[-0.16, 0, -0.14]}>
            <boxGeometry args={[0.088, 0.2, 0.036]} />
            <meshStandardMaterial
              color={scarfStripeMap ? '#ffffff' : PALETTE.cherryRed}
              map={scarfStripeMap}
              roughness={0.8}
            />
          </mesh>
          <mesh position={[0.018, -0.21, 0.025]}>
            <sphereGeometry args={[0.038, 8, 8]} />
            <meshStandardMaterial color={PALETTE.icing} roughness={0.85} />
          </mesh>
        </group>
      </group>

      {/* LEFT ARM (+X) & SCULPTED MITTEN */}
      <group ref={leftArmRef} position={[0.33, 0.91, 0]} rotation={[0, 0, 0.22]}>
        <mesh>
          <sphereGeometry args={[0.118, 12, 12]} />
          <meshStandardMaterial
            color={profile.color}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.035}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <cylinderGeometry args={[0.098, 0.112, 0.26, 12]} />
          <meshStandardMaterial
            color={profile.color}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.035}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, -0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.105, 0.034, 10, 16]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
        </mesh>
        {/* Sculpted mitten palm + inner thumb */}
        <mesh position={[0, -0.345, 0.015]} scale={[0.92, 1.15, 0.98]}>
          <sphereGeometry args={[0.094, 12, 12]} />
          <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.7} />
        </mesh>
        <mesh position={[-0.065, -0.315, 0.068]} scale={[0.9, 1.15, 0.9]}>
          <sphereGeometry args={[0.042, 8, 8]} />
          <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.7} />
        </mesh>
      </group>

      {/* RIGHT ARM (-X) & SCULPTED MITTEN */}
      <group ref={rightArmRef} position={[-0.33, 0.91, 0]} rotation={[0, 0, -0.22]}>
        <mesh>
          <sphereGeometry args={[0.118, 12, 12]} />
          <meshStandardMaterial
            color={profile.color}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.035}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, -0.14, 0]}>
          <cylinderGeometry args={[0.098, 0.112, 0.26, 12]} />
          <meshStandardMaterial
            color={profile.color}
            map={woolMap}
            bumpMap={woolBumpMap}
            bumpScale={0.035}
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, -0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.105, 0.034, 10, 16]} />
          <meshStandardMaterial color={PALETTE.icing} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.345, 0.015]} scale={[0.92, 1.15, 0.98]}>
          <sphereGeometry args={[0.094, 12, 12]} />
          <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.7} />
        </mesh>
        <mesh position={[0.065, -0.315, 0.068]} scale={[0.9, 1.15, 0.9]}>
          <sphereGeometry args={[0.042, 8, 8]} />
          <meshStandardMaterial color={PALETTE.cherryRed} roughness={0.7} />
        </mesh>
      </group>

      {/* EXPRESSIVE HEAD & FESTIVE HAT GROUP (Pivoted at neck y=1.12) */}
      <group ref={headRef} position={[0, 1.12, 0]}>
        {/* Porcelain rosy-peach head */}
        <mesh position={[0, 0.22, 0]} scale={[1.05, 0.95, 1.0]} receiveShadow>
          <sphereGeometry args={[0.355, 24, 20]} />
          <meshStandardMaterial color={SKIN_TONE} roughness={0.56} />
        </mesh>

        {/* Rounded ears with soft pink inner dimples */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.36, 0.2, -0.02]}>
            <mesh scale={[0.62, 1.0, 0.85]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color={SKIN_TONE} roughness={0.56} />
            </mesh>
            <mesh position={[side * 0.015, 0, 0.012]} scale={[0.45, 0.65, 0.55]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#f5a79c" roughness={0.65} />
            </mesh>
          </group>
        ))}

        {/* Chestnut hair back/nape cap + peeking front fringe bangs */}
        <mesh position={[0, 0.24, -0.07]} scale={[1.06, 0.97, 0.98]}>
          <sphereGeometry args={[0.348, 20, 16]} />
          <meshStandardMaterial color={HAIR_COLOR} roughness={0.74} />
        </mesh>
        {[
          [-0.17, 0.38, 0.24, 0.092],
          [-0.04, 0.41, 0.265, 0.1],
          [0.1, 0.4, 0.26, 0.096],
          [0.21, 0.37, 0.22, 0.085],
        ].map(([x, y, z, r], idx) => (
          <mesh key={idx} position={[x!, y!, z!]} scale={[1.1, 0.85, 0.8]}>
            <sphereGeometry args={[r!, 10, 10]} />
            <meshStandardMaterial color={HAIR_COLOR} roughness={0.72} />
          </mesh>
        ))}

        {/* Glossy espresso eyes + dual specular catchlights + blinking */}
        <group ref={eyesGroupRef} position={[0, 0.22, 0.32]}>
          {[-0.12, 0.12].map((x, idx) => (
            <group key={idx} position={[x, 0, 0]}>
              <mesh scale={[0.92, 1.2, 0.65]}>
                <sphereGeometry args={[0.056, 14, 14]} />
                <meshStandardMaterial color={EYE_COLOR} roughness={0.1} metalness={0.05} />
              </mesh>
              <mesh position={[-0.018, 0.022, 0.034]}>
                <sphereGeometry args={[0.02, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0.016, -0.016, 0.036]}>
                <sphereGeometry args={[0.01, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
        </group>

        {/* Soft curved eyebrows */}
        {[-0.125, 0.125].map((x, idx) => (
          <mesh
            key={idx}
            position={[x, 0.31, 0.315]}
            rotation={[0, 0, idx === 0 ? 0.12 : -0.12]}
            scale={[1.5, 0.45, 0.6]}
          >
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshStandardMaterial color={HAIR_COLOR} roughness={0.7} />
          </mesh>
        ))}

        {/* Button nose */}
        <mesh position={[0, 0.165, 0.358]} scale={[1.15, 0.9, 0.95]}>
          <sphereGeometry args={[0.042, 12, 10]} />
          <meshStandardMaterial color={SKIN_NOSE} roughness={0.55} />
        </mesh>

        {/* Rosy winter blush cheeks */}
        {[-0.215, 0.215].map((x, idx) => (
          <mesh key={idx} position={[x, 0.145, 0.292]} scale={[1.28, 0.8, 0.5]}>
            <sphereGeometry args={[0.058, 10, 10]} />
            <meshStandardMaterial color={SKIN_BLUSH} roughness={0.65} />
          </mesh>
        ))}

        {/* Warm happy smile */}
        <mesh position={[0, 0.115, 0.334]} rotation={[0.18, 0, Math.PI * 1.1]}>
          <torusGeometry args={[0.056, 0.013, 8, 16, Math.PI * 0.8]} />
          <meshStandardMaterial color={SMILE_COLOR} roughness={0.45} />
        </mesh>

        {/* Upgraded Hat mounted cleanly atop head */}
        <UpgradedHat
          hat={profile.hat}
          coatColor={profile.color}
          woolMap={woolMap}
          woolBumpMap={woolBumpMap}
        />
      </group>

      {/* Snowball-hit frosty splash overlay */}
      <group ref={frostOverlayRef} visible={false}>
        <mesh position={[0, 0.84, 0.25]}>
          <sphereGeometry args={[0.42, 12, 12]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.74} roughness={0.65} />
        </mesh>
        <mesh position={[-0.18, 1.32, 0.22]}>
          <sphereGeometry args={[0.21, 10, 10]} />
          <meshStandardMaterial color="#ffffff" roughness={0.65} />
        </mesh>
      </group>
    </group>
  );
}
