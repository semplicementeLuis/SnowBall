import { useFrame } from '@react-three/fiber';
import {
  PROXIMITY_CHAT_RADIUS,
  type PlayerProfile,
} from '@snowglobe/shared';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { RemotePlayerData } from '../hooks/useMultiplayer';
import {
  createDefaultAvatarAnimState,
  FestiveAvatarModel,
} from './FestiveAvatarModel';
import type { LocalPlayerPose } from './FirstPersonController';
import { createCandyStripeTexture } from './palette';
import { getSceneTextures } from './textures';

function createNicknameTexture(nickname: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 74;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Cocoa timber plaque background
    ctx.fillStyle = 'rgba(59, 30, 16, 0.92)';
    ctx.beginPath();
    ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 26);
    ctx.fill();

    // Brass trim border
    ctx.strokeStyle = '#F4B942';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Player coat color gumdrop badge on left
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(38, canvas.height / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF7E8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FFF7E8';
    ctx.font = 'bold 27px Fredoka, Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nickname.slice(0, 18), canvas.width / 2 + 12, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawSpeechBubbleCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  isInterim: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = isInterim ? 'rgba(255, 247, 232, 0.92)' : '#FFF7E8';
  ctx.beginPath();
  ctx.roundRect(16, 12, canvas.width - 32, 128, 28);
  ctx.fill();

  // Storybook pointer tail
  ctx.beginPath();
  ctx.moveTo(240, 138);
  ctx.lineTo(256, 166);
  ctx.lineTo(272, 138);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#5E341E';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(16, 12, canvas.width - 32, 128, 28);
  ctx.stroke();

  ctx.fillStyle = isInterim ? '#7A4A2A' : '#3B1E10';
  ctx.font = `${isInterim ? 'italic ' : 'bold '}26px Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > 430 && current) {
      lines.push(current);
      current = w;
      if (lines.length === 2) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < 2) {
    lines.push(current);
  }

  if (lines.length === 1) {
    ctx.fillText(lines[0] ?? '', canvas.width / 2, 76);
  } else {
    ctx.fillText(lines[0] ?? '', canvas.width / 2, 56);
    ctx.fillText(lines[1] ?? '', canvas.width / 2, 96);
  }
}

function drawReactionCanvas(canvas: HTMLCanvasElement, emoji: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '82px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 68);
}

function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function LocalAvatar({
  profile,
  localPoseRef,
  throwTriggerRef,
  visible,
}: {
  profile: PlayerProfile;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  throwTriggerRef: MutableRefObject<number>;
  visible: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const animStateRef = useRef(createDefaultAvatarAnimState());
  const prevPosRef = useRef({
    x: localPoseRef.current.x,
    z: localPoseRef.current.z,
    initialized: false,
  });

  const texLib = useMemo(() => getSceneTextures(), []);
  const scarfStripeTex = useMemo(() => createCandyStripeTexture(2, 1), []);

  useEffect(() => {
    return () => {
      scarfStripeTex.dispose();
    };
  }, [scarfStripeTex]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    const body = bodyGroupRef.current;
    if (!root || !body) return;

    const dt = Math.min(delta, 0.05);
    const lp = localPoseRef.current;

    if (!prevPosRef.current.initialized) {
      prevPosRef.current.x = lp.x;
      prevPosRef.current.z = lp.z;
      prevPosRef.current.initialized = true;
    }

    const dx = lp.x - prevPosRef.current.x;
    const dz = lp.z - prevPosRef.current.z;
    prevPosRef.current.x = lp.x;
    prevPosRef.current.z = lp.z;

    const instSpeed = dt > 1e-4 ? Math.hypot(dx, dz) / dt : 0;
    const anim = animStateRef.current;
    anim.speed += (instSpeed - anim.speed) * (1 - Math.exp(-16 * dt));
    anim.isGrounded = lp.y <= 0.05;
    anim.isSprinting = anim.speed > 6.2;
    anim.throwSeq = throwTriggerRef.current;

    root.position.set(lp.x, lp.y, lp.z);
    body.rotation.y = lp.yaw + Math.PI;
  });

  return (
    <group ref={rootRef} visible={visible}>
      <group ref={bodyGroupRef}>
        <FestiveAvatarModel
          profile={profile}
          animStateRef={animStateRef}
          woolMap={texLib.knittedWool.map}
          woolBumpMap={texLib.knittedWool.bumpMap}
          scarfStripeMap={scarfStripeTex}
        />
      </group>
    </group>
  );
}

function RemoteAvatarInstance({
  id,
  profile,
  remotePlayersRef,
  localPoseRef,
  mutedIdsRef,
  scarfStripeTex,
}: {
  id: string;
  profile: PlayerProfile;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  mutedIdsRef: MutableRefObject<Set<string>>;
  scarfStripeTex: THREE.Texture;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const bubbleSpriteRef = useRef<THREE.Sprite>(null);
  const reactionSpriteRef = useRef<THREE.Sprite>(null);

  const animStateRef = useRef(createDefaultAvatarAnimState());
  const lastChatKeyRef = useRef('');
  const lastReactionEmojiRef = useRef('');

  const bubbleResources = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 176;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);

  const reactionResources = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);

  const texLib = useMemo(() => getSceneTextures(), []);
  const nameTex = useMemo(
    () => createNicknameTexture(profile.nickname, profile.color),
    [profile.nickname, profile.color],
  );

  useEffect(() => {
    return () => {
      nameTex.dispose();
    };
  }, [nameTex]);

  useEffect(() => {
    return () => {
      bubbleResources.texture.dispose();
      reactionResources.texture.dispose();
    };
  }, [bubbleResources, reactionResources]);

  useFrame((_, delta) => {
    const data = remotePlayersRef.current.get(id);
    const root = rootRef.current;
    const body = bodyGroupRef.current;
    if (!data || !root || !body) return;

    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-14 * dt);

    const prevX = data.currentPos.x;
    const prevZ = data.currentPos.z;

    data.currentPos.x += (data.targetPos.x - data.currentPos.x) * lerpFactor;
    data.currentPos.y += (data.targetPos.y - data.currentPos.y) * lerpFactor;
    data.currentPos.z += (data.targetPos.z - data.currentPos.z) * lerpFactor;

    const rotDelta = normalizeAngleDelta(data.currentRotY, data.targetRotY);
    data.currentRotY += rotDelta * lerpFactor;

    root.position.set(data.currentPos.x, data.currentPos.y, data.currentPos.z);

    // Note: local player forward is -Z at yaw=0, avatar face is +Z -> +PI flip
    const now = Date.now();
    const isMovingRecent = now - data.lastMoveMs < 200;
    const stepSpeed = dt > 1e-4
      ? Math.hypot(data.currentPos.x - prevX, data.currentPos.z - prevZ) / dt
      : 0;
    const anim = animStateRef.current;
    const targetSpeed = isMovingRecent ? Math.max(stepSpeed, 2.5) : stepSpeed;
    anim.speed += (targetSpeed - anim.speed) * (1 - Math.exp(-12 * dt));
    anim.isGrounded = data.currentPos.y <= 0.05;
    anim.hitUntilMs = data.hitUntilMs;

    body.rotation.y = data.currentRotY + Math.PI;

    // Proximity Speech Bubble
    const isMuted = mutedIdsRef.current.has(id);
    const bubbleSprite = bubbleSpriteRef.current;
    if (bubbleSprite) {
      const lp = localPoseRef.current;
      const dist = Math.hypot(data.currentPos.x - lp.x, data.currentPos.z - lp.z);
      const chat = data.chat;

      if (!isMuted && chat && now < chat.expiresAt && dist <= PROXIMITY_CHAT_RADIUS) {
        const key = `${chat.text}|${chat.isInterim ? 1 : 0}`;
        if (key !== lastChatKeyRef.current) {
          lastChatKeyRef.current = key;
          drawSpeechBubbleCanvas(bubbleResources.canvas, chat.text, chat.isInterim);
          bubbleResources.texture.needsUpdate = true;
        }
        bubbleSprite.visible = true;
      } else {
        bubbleSprite.visible = false;
      }
    }

    // Floating Emoji Reaction
    const reactionSprite = reactionSpriteRef.current;
    if (reactionSprite) {
      const react = data.reaction;
      if (!isMuted && react && now < react.expiresAt) {
        if (react.emoji !== lastReactionEmojiRef.current) {
          lastReactionEmojiRef.current = react.emoji;
          drawReactionCanvas(reactionResources.canvas, react.emoji);
          reactionResources.texture.needsUpdate = true;
        }
        reactionSprite.visible = true;
        const elapsed = (3500 - (react.expiresAt - now)) / 3500;
        reactionSprite.position.y = 2.72 + elapsed * 0.6;
        reactionSprite.material.opacity = Math.min(1, (1 - elapsed) * 2.2);
      } else {
        reactionSprite.visible = false;
      }
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={bodyGroupRef}>
        <FestiveAvatarModel
          profile={profile}
          animStateRef={animStateRef}
          woolMap={texLib.knittedWool.map}
          woolBumpMap={texLib.knittedWool.bumpMap}
          scarfStripeMap={scarfStripeTex}
        />
      </group>

      {/* Nickname Sprite */}
      <sprite position={[0, 2.34, 0]} scale={[1.45, 0.32, 1]}>
        <spriteMaterial map={nameTex} transparent depthWrite={false} />
      </sprite>

      {/* Proximity Speech Bubble Sprite */}
      <sprite ref={bubbleSpriteRef} position={[0, 2.95, 0]} scale={[2.6, 0.9, 1]} visible={false}>
        <spriteMaterial map={bubbleResources.texture} transparent depthWrite={false} />
      </sprite>

      {/* Emoji Reaction Sprite */}
      <sprite ref={reactionSpriteRef} position={[0, 2.72, 0]} scale={[0.75, 0.75, 1]} visible={false}>
        <spriteMaterial map={reactionResources.texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

export function RemoteAvatars({
  roster,
  remotePlayersRef,
  localPoseRef,
  mutedIds,
}: {
  roster: Array<{ id: string; profile: PlayerProfile }>;
  remotePlayersRef: MutableRefObject<Map<string, RemotePlayerData>>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  mutedIds: Set<string>;
}) {
  const mutedIdsRef = useRef(mutedIds);
  mutedIdsRef.current = mutedIds;

  const scarfStripeTex = useMemo(() => createCandyStripeTexture(2, 1), []);
  useEffect(() => {
    return () => {
      scarfStripeTex.dispose();
    };
  }, [scarfStripeTex]);

  return (
    <group>
      {roster.map((player) => (
        <RemoteAvatarInstance
          key={player.id}
          id={player.id}
          profile={player.profile}
          remotePlayersRef={remotePlayersRef}
          localPoseRef={localPoseRef}
          mutedIdsRef={mutedIdsRef}
          scarfStripeTex={scarfStripeTex}
        />
      ))}
    </group>
  );
}
