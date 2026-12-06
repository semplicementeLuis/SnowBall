import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import type { TouchInputState } from '../scene/FirstPersonController';
import { SnowflakeEmblem } from './FestiveOrnaments';

interface TouchControlsProps {
  active: boolean;
  touchInputRef: MutableRefObject<TouchInputState>;
}

const STICK_MAX_RADIUS = 40;

export function TouchControls({ active, touchInputRef }: TouchControlsProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  const stickTouchIdRef = useRef<number | null>(null);
  const stickOriginRef = useRef({ x: 0, y: 0 });
  const lookTouchIdRef = useRef<number | null>(null);
  const lookLastRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(coarse || hasTouch);
  }, []);

  if (!active || !isTouchDevice) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Right-half touch-drag look zone */}
      <div
        className="pointer-events-auto absolute inset-y-0 right-0 w-1/2 touch-none"
        onTouchStart={(e) => {
          if (lookTouchIdRef.current !== null) return;
          const touch = e.changedTouches[0];
          if (!touch) return;
          lookTouchIdRef.current = touch.identifier;
          lookLastRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const touch = e.changedTouches[i];
            if (touch && touch.identifier === lookTouchIdRef.current) {
              const dx = touch.clientX - lookLastRef.current.x;
              const dy = touch.clientY - lookLastRef.current.y;
              lookLastRef.current = { x: touch.clientX, y: touch.clientY };
              touchInputRef.current.lookDeltaX += dx;
              touchInputRef.current.lookDeltaY += dy;
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const touch = e.changedTouches[i];
            if (touch && touch.identifier === lookTouchIdRef.current) {
              lookTouchIdRef.current = null;
              break;
            }
          }
        }}
        onTouchCancel={() => {
          lookTouchIdRef.current = null;
        }}
      />

      {/* Bottom-left Frosted Cocoa thumbstick */}
      <div
        className="pointer-events-auto absolute bottom-20 left-4 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-[#E8B86D]/60 bg-[#22120A]/60 shadow-[0_4px_0_rgba(18,8,4,0.65)] backdrop-blur-md sm:bottom-24 sm:left-6"
        onTouchStart={(e) => {
          if (stickTouchIdRef.current !== null) return;
          const touch = e.changedTouches[0];
          if (!touch) return;
          const rect = e.currentTarget.getBoundingClientRect();
          stickTouchIdRef.current = touch.identifier;
          stickOriginRef.current = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const touch = e.changedTouches[i];
            if (touch && touch.identifier === stickTouchIdRef.current) {
              let dx = touch.clientX - stickOriginRef.current.x;
              let dy = touch.clientY - stickOriginRef.current.y;
              const dist = Math.hypot(dx, dy);
              if (dist > STICK_MAX_RADIUS) {
                dx = (dx / dist) * STICK_MAX_RADIUS;
                dy = (dy / dist) * STICK_MAX_RADIUS;
              }
              setKnobOffset({ x: dx, y: dy });
              touchInputRef.current.moveX = dx / STICK_MAX_RADIUS;
              touchInputRef.current.moveZ = -dy / STICK_MAX_RADIUS;
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const touch = e.changedTouches[i];
            if (touch && touch.identifier === stickTouchIdRef.current) {
              stickTouchIdRef.current = null;
              setKnobOffset({ x: 0, y: 0 });
              touchInputRef.current.moveX = 0;
              touchInputRef.current.moveZ = 0;
              break;
            }
          }
        }}
        onTouchCancel={() => {
          stickTouchIdRef.current = null;
          setKnobOffset({ x: 0, y: 0 });
          touchInputRef.current.moveX = 0;
          touchInputRef.current.moveZ = 0;
        }}
      >
        <div
          className="toy-gloss h-12 w-12 rounded-full border-2 border-[#5C331C] bg-[#FFF9F0] shadow-[0_3px_0_#381E11]"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-right Throw & Jump action buttons */}
      <div className="pointer-events-auto absolute bottom-20 right-4 flex flex-col items-center gap-3 sm:bottom-24 sm:right-6">
        <button
          type="button"
          className="toy-gloss flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 border-[#E8B86D]/80 bg-[#22120A]/85 text-[#7DD3FC] shadow-[0_4px_0_rgba(18,8,4,0.75)] backdrop-blur-md active:translate-y-[2px] active:shadow-[0_2px_0_rgba(18,8,4,0.75)]"
          aria-label="Throw Snowball"
          onTouchStart={(e) => {
            e.preventDefault();
            touchInputRef.current.throwRequested = true;
          }}
        >
          <SnowflakeEmblem className="h-7 w-7" />
        </button>

        <button
          type="button"
          className="font-display toy-gloss flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-[#8A1616] bg-[#D62828] text-xs font-bold uppercase tracking-wider text-[#FFF9F0] shadow-[0_4px_0_#7A1414] active:translate-y-[2px] active:shadow-[0_2px_0_#7A1414]"
          onTouchStart={(e) => {
            e.preventDefault();
            touchInputRef.current.jumpRequested = true;
          }}
        >
          Jump
        </button>
      </div>
    </div>
  );
}
