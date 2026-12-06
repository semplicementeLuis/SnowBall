import { useFrame, useThree } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { playSnowFootstep, playSnowLand } from './footsteps';
import {
  PLAYER_EYE_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  resolvePlayerCollision,
} from './plazaLayout';

export interface TouchInputState {
  moveX: number;
  moveZ: number;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpRequested: boolean;
  throwRequested: boolean;
}

export interface LocalPlayerPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

interface FirstPersonControllerProps {
  active: boolean;
  viewMode: 'first-person' | 'third-person';
  disabled?: boolean;
  touchInputRef: MutableRefObject<TouchInputState>;
  localPoseRef: MutableRefObject<LocalPlayerPose>;
  onPointerLockChange: (locked: boolean) => void;
  onMove?: (x: number, y: number, z: number, yaw: number) => void;
  onThrowSnowball?: () => void;
}

const WALK_SPEED = 5.4;
const SPRINT_SPEED = 8.4;
const WALK_FOV = 62;
const SPRINT_FOV = 67;
const KEY_TURN_SPEED = 1.9;
const JUMP_VELOCITY = 5.6;
const GRAVITY = 17.0;
const MIN_PITCH = -1.28;
const MAX_PITCH = 1.38;
const THIRD_PERSON_MIN_PITCH = -0.82;
const THIRD_PERSON_MAX_PITCH = 0.38;
const THIRD_PERSON_DIST = 3.85;
const THIRD_PERSON_TARGET_HEIGHT = 1.32;

export function FirstPersonController({
  active,
  viewMode,
  disabled = false,
  touchInputRef,
  localPoseRef,
  onPointerLockChange,
  onMove,
  onThrowSnowball,
}: FirstPersonControllerProps) {
  const { camera, gl } = useThree();

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onThrowRef = useRef(onThrowSnowball);
  onThrowRef.current = onThrowSnowball;

  const keysRef = useRef<Set<string>>(new Set());
  const posRef = useRef<{ x: number; y: number; z: number }>({
    x: PLAYER_SPAWN.x,
    y: 0,
    z: PLAYER_SPAWN.z,
  });
  const velRef = useRef({ x: 0, y: 0, z: 0 });
  const lookRef = useRef<{ yaw: number; pitch: number }>({
    yaw: PLAYER_SPAWN.yaw,
    pitch: -0.04,
  });
  const groundedRef = useRef(true);
  const bobPhaseRef = useRef(0);
  const lastStepIndexRef = useRef(0);
  const bobWeightRef = useRef(0);
  const landingDipRef = useRef(0);
  const thirdPersonCamRef = useRef(new THREE.Vector3());
  const thirdPersonInitializedRef = useRef(false);

  const isDraggingRef = useRef(false);
  const dragDistanceRef = useRef(0);
  const lastPointerRef = useRef({ x: 0, y: 0 });

  // Sync camera projection and Euler order whenever First-Person becomes active
  useEffect(() => {
    if (!active || disabled) {
      keysRef.current.clear();
      isDraggingRef.current = false;
      if (document.pointerLockElement === gl.domElement) {
        document.exitPointerLock();
      }
      if (!active) return;
    }

    if (!active) {
      thirdPersonInitializedRef.current = false;
      return;
    }

    camera.rotation.order = 'YXZ';
    if (viewMode === 'third-person') {
      if (lookRef.current.pitch > -0.06) {
        lookRef.current.pitch = -0.18;
      }
      lookRef.current.pitch = Math.max(
        THIRD_PERSON_MIN_PITCH,
        Math.min(THIRD_PERSON_MAX_PITCH, lookRef.current.pitch),
      );
      thirdPersonInitializedRef.current = false;
    } else {
      thirdPersonInitializedRef.current = false;
      camera.position.set(
        posRef.current.x,
        posRef.current.y + PLAYER_EYE_HEIGHT,
        posRef.current.z,
      );
      camera.rotation.set(lookRef.current.pitch, lookRef.current.yaw, 0, 'YXZ');
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = WALK_FOV;
      camera.updateProjectionMatrix();
    }
  }, [active, viewMode, disabled, camera, gl.domElement]);

  // Keyboard listeners
  useEffect(() => {
    if (!active || disabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'KeyF' && !e.repeat) {
        onThrowRef.current?.();
      }

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      isDraggingRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [active, disabled]);

  // Pointer lock + drag-to-look listeners on canvas element
  useEffect(() => {
    const dom = gl.domElement;

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      onPointerLockChange(locked);
    };

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    return () => {
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      if (document.pointerLockElement === dom) {
        document.exitPointerLock();
      }
      onPointerLockChange(false);
    };
  }, [gl.domElement, onPointerLockChange]);

  useEffect(() => {
    if (!active || disabled) return;
    const dom = gl.domElement;

    const minPitch = viewMode === 'third-person' ? THIRD_PERSON_MIN_PITCH : MIN_PITCH;
    const maxPitch = viewMode === 'third-person' ? THIRD_PERSON_MAX_PITCH : MAX_PITCH;
    const clampPitch = (p: number) => Math.max(minPitch, Math.min(maxPitch, p));

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (document.pointerLockElement === dom) {
        onThrowRef.current?.();
        return;
      }
      isDraggingRef.current = true;
      dragDistanceRef.current = 0;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === dom) {
        const sens = 0.0022;
        lookRef.current.yaw -= e.movementX * sens;
        lookRef.current.pitch = clampPitch(lookRef.current.pitch - e.movementY * sens);
        return;
      }

      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      dragDistanceRef.current += Math.hypot(dx, dy);

      const dragSens = 0.0032;
      lookRef.current.yaw -= dx * dragSens;
      lookRef.current.pitch = clampPitch(lookRef.current.pitch - dy * dragSens);
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onClick = async () => {
      if (document.pointerLockElement === dom) return;
      if (dragDistanceRef.current > 6) return;
      try {
        await Promise.resolve(dom.requestPointerLock());
      } catch {
        // Fallback drag-to-look remains active if pointer lock is blocked
      }
    };

    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('click', onClick);

    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('click', onClick);
    };
  }, [active, viewMode, disabled, gl.domElement]);

  useFrame((_, delta) => {
    if (!active || disabled) return;

    const dt = Math.min(delta, 0.05);
    const keys = keysRef.current;
    const touch = touchInputRef.current;

    if (touch.throwRequested) {
      touch.throwRequested = false;
      onThrowRef.current?.();
    }

    // Consume touch look deltas
    if (touch.lookDeltaX !== 0 || touch.lookDeltaY !== 0) {
      const touchSens = 0.0042;
      const minPitch = viewMode === 'third-person' ? THIRD_PERSON_MIN_PITCH : MIN_PITCH;
      const maxPitch = viewMode === 'third-person' ? THIRD_PERSON_MAX_PITCH : MAX_PITCH;
      lookRef.current.yaw -= touch.lookDeltaX * touchSens;
      lookRef.current.pitch = Math.max(
        minPitch,
        Math.min(maxPitch, lookRef.current.pitch - touch.lookDeltaY * touchSens),
      );
      touch.lookDeltaX = 0;
      touch.lookDeltaY = 0;
    }

    // Q/E keyboard yaw turning
    const turnInput = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);
    if (turnInput !== 0) {
      lookRef.current.yaw += turnInput * KEY_TURN_SPEED * dt;
    }

    // Movement input (WASD + Arrows + Touch stick)
    let forwardInput =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) +
      touch.moveZ;
    let strafeInput =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) +
      touch.moveX;

    const inputMag = Math.hypot(forwardInput, strafeInput);
    if (inputMag > 1) {
      forwardInput /= inputMag;
      strafeInput /= inputMag;
    }

    const isSprinting =
      (keys.has('ShiftLeft') || keys.has('ShiftRight')) && inputMag > 0.1;
    const targetSpeed = isSprinting ? SPRINT_SPEED : WALK_SPEED;

    const yaw = lookRef.current.yaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const targetVelX = (forwardX * forwardInput + rightX * strafeInput) * targetSpeed;
    const targetVelZ = (forwardZ * forwardInput + rightZ * strafeInput) * targetSpeed;

    const accelFactor = 1 - Math.exp(-(groundedRef.current ? 12 : 4.5) * dt);
    velRef.current.x += (targetVelX - velRef.current.x) * accelFactor;
    velRef.current.z += (targetVelZ - velRef.current.z) * accelFactor;

    // Jump input
    const wantJump = keys.has('Space') || touch.jumpRequested;
    touch.jumpRequested = false;
    if (wantJump && groundedRef.current) {
      velRef.current.y = JUMP_VELOCITY;
      groundedRef.current = false;
    }

    // Vertical physics
    const prevVelY = velRef.current.y;
    const wasGrounded = groundedRef.current;
    velRef.current.y -= GRAVITY * dt;
    posRef.current.y += velRef.current.y * dt;

    if (posRef.current.y <= 0) {
      posRef.current.y = 0;
      if (!wasGrounded && prevVelY < -1.5) {
        const strength = Math.min(1, Math.abs(prevVelY) / 8);
        landingDipRef.current = Math.min(0.16, Math.abs(prevVelY) * 0.024);
        playSnowLand(strength);
      }
      velRef.current.y = 0;
      groundedRef.current = true;
    }

    // Horizontal step + collision resolution
    const prevX = posRef.current.x;
    const prevZ = posRef.current.z;
    const candidateX = prevX + velRef.current.x * dt;
    const candidateZ = prevZ + velRef.current.z * dt;

    const resolved = resolvePlayerCollision(candidateX, candidateZ, PLAYER_RADIUS);
    posRef.current.x = resolved.x;
    posRef.current.z = resolved.z;

    if (dt > 1e-5) {
      if (Math.abs(resolved.x - candidateX) > 1e-4) {
        velRef.current.x = (resolved.x - prevX) / dt;
      }
      if (Math.abs(resolved.z - candidateZ) > 1e-4) {
        velRef.current.z = (resolved.z - prevZ) / dt;
      }
    }

    // Head-bob & snow footsteps
    const actualHorizSpeed = Math.hypot(posRef.current.x - prevX, posRef.current.z - prevZ) / Math.max(dt, 1e-4);
    const isMovingOnGround = groundedRef.current && actualHorizSpeed > 0.45 && inputMag > 0.05;

    if (isMovingOnGround) {
      bobPhaseRef.current += actualHorizSpeed * dt * 1.45;
      bobWeightRef.current += (1 - bobWeightRef.current) * (1 - Math.exp(-10 * dt));

      const stepIdx = Math.floor(bobPhaseRef.current / Math.PI);
      if (stepIdx > lastStepIndexRef.current) {
        lastStepIndexRef.current = stepIdx;
        playSnowFootstep(isSprinting);
      }
    } else {
      bobWeightRef.current *= Math.exp(-10 * dt);
    }

    landingDipRef.current *= Math.exp(-14 * dt);

    const bobY = Math.sin(bobPhaseRef.current * 2) * 0.052 * bobWeightRef.current;
    const bobSide = Math.cos(bobPhaseRef.current) * 0.025 * bobWeightRef.current;

    if (viewMode === 'third-person') {
      const clampedPitch = Math.max(
        THIRD_PERSON_MIN_PITCH,
        Math.min(THIRD_PERSON_MAX_PITCH, lookRef.current.pitch),
      );
      lookRef.current.pitch = clampedPitch;

      const cosP = Math.cos(clampedPitch);
      const lookDirX = -Math.sin(lookRef.current.yaw) * cosP;
      const lookDirY = Math.sin(clampedPitch);
      const lookDirZ = -Math.cos(lookRef.current.yaw) * cosP;

      const targetX = posRef.current.x;
      const targetY = posRef.current.y + THIRD_PERSON_TARGET_HEIGHT - landingDipRef.current * 0.4;
      const targetZ = posRef.current.z;

      let camX = targetX - lookDirX * THIRD_PERSON_DIST;
      let camY = Math.max(0.55, targetY - lookDirY * THIRD_PERSON_DIST);
      let camZ = targetZ - lookDirZ * THIRD_PERSON_DIST;

      // Keep camera cleanly inside glass dome radius
      const camR = Math.hypot(camX, camZ);
      if (camR > 21.8) {
        const s = 21.8 / camR;
        camX *= s;
        camZ *= s;
      }

      if (!thirdPersonInitializedRef.current) {
        thirdPersonCamRef.current.set(camX, camY, camZ);
        thirdPersonInitializedRef.current = true;
      } else {
        const follow = 1 - Math.exp(-15 * dt);
        thirdPersonCamRef.current.x += (camX - thirdPersonCamRef.current.x) * follow;
        thirdPersonCamRef.current.y += (camY - thirdPersonCamRef.current.y) * follow;
        thirdPersonCamRef.current.z += (camZ - thirdPersonCamRef.current.z) * follow;
      }

      camera.position.copy(thirdPersonCamRef.current);
      camera.lookAt(targetX, targetY, targetZ);
    } else {
      camera.position.set(
        posRef.current.x + rightX * bobSide,
        posRef.current.y + PLAYER_EYE_HEIGHT + bobY - landingDipRef.current,
        posRef.current.z + rightZ * bobSide,
      );
      camera.rotation.set(lookRef.current.pitch, lookRef.current.yaw, 0, 'YXZ');
    }

    localPoseRef.current.x = posRef.current.x;
    localPoseRef.current.y = posRef.current.y;
    localPoseRef.current.z = posRef.current.z;
    localPoseRef.current.yaw = lookRef.current.yaw;
    localPoseRef.current.pitch = lookRef.current.pitch;
    onMoveRef.current?.(
      posRef.current.x,
      posRef.current.y,
      posRef.current.z,
      lookRef.current.yaw,
    );

    // Dynamic FOV sprint feel
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isSprinting && actualHorizSpeed > WALK_SPEED + 0.5 ? SPRINT_FOV : WALK_FOV;
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-8 * dt));
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
