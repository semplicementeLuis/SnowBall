import type { AvatarHat } from '@snowglobe/shared';

export function IcingDripCap({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none select-none ${className}`}>
      <div className="candy-ribbon h-2.5 w-full border-b-2 border-[#5E341E]" />
      <svg
        viewBox="0 0 420 26"
        preserveAspectRatio="none"
        className="block h-5 w-full"
        aria-hidden="true"
      >
        <path
          d="M0,0 L420,0 L420,10 C408,22 392,22 384,11 C376,24 358,24 350,12 C340,21 324,20 315,10 C306,25 286,25 278,12 C268,20 250,21 242,10 C232,25 212,24 204,11 C195,21 178,20 170,10 C160,24 140,24 132,12 C122,20 105,21 97,11 C88,24 68,24 60,11 C50,20 34,21 25,10 C17,21 6,21 0,12 Z"
          fill="#FFFFFF"
        />
        <path
          d="M420,10 C408,22 392,22 384,11 C376,24 358,24 350,12 C340,21 324,20 315,10 C306,25 286,25 278,12 C268,20 250,21 242,10 C232,25 212,24 204,11 C195,21 178,20 170,10 C160,24 140,24 132,12 C122,20 105,21 97,11 C88,24 68,24 60,11 C50,20 34,21 25,10 C17,21 6,21 0,12"
          fill="none"
          stroke="#DFC4A3"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function HollySprig({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 40"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* Left holly leaf */}
      <path
        d="M23,21 C15,24 7,20 3,13 C9,11 11,7 14,3 C19,7 22,12 24,18 Z"
        fill="#217A4B"
        stroke="#14532D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M10,11 L21,18" stroke="#6EE7B7" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
      {/* Right holly leaf */}
      <path
        d="M24,20 C31,26 40,24 45,17 C40,14 39,9 36,5 C31,7 26,12 24,18 Z"
        fill="#1E6B43"
        stroke="#14532D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M38,14 L26,19" stroke="#6EE7B7" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
      {/* Three glossy crimson berries */}
      <circle cx="24" cy="24" r="5" fill="#D62828" stroke="#7A1414" strokeWidth="1.8" />
      <circle cx="19" cy="18" r="4.3" fill="#E63946" stroke="#7A1414" strokeWidth="1.8" />
      <circle cx="29" cy="18" r="4.3" fill="#D62828" stroke="#7A1414" strokeWidth="1.8" />
      {/* Specular dots */}
      <circle cx="22.6" cy="22.4" r="1.3" fill="#FFF7E8" />
      <circle cx="17.8" cy="16.6" r="1.1" fill="#FFF7E8" />
      <circle cx="27.8" cy="16.6" r="1.1" fill="#FFF7E8" />
    </svg>
  );
}

export function SnowflakeEmblem({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.8L7.5 9.4l-1-2.8M19.5 14.2l-3 .4 1 2.8M19.5 9.8l-3-.4 1-2.8M4.5 14.2l3 .4-1 2.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HatIcon({ hat, className = 'h-7 w-7' }: { hat: AvatarHat; className?: string }) {
  if (hat === 'santa') {
    return (
      <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
        <path
          d="M6,22 C7,11 16,5 26,8 L31,15 C27,13 24,15 24,22 Z"
          fill="#D62828"
          stroke="#5E341E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="4" y="20" width="24" height="6" rx="3" fill="#FFF7E8" stroke="#5E341E" strokeWidth="2" />
        <circle cx="31" cy="16" r="3.6" fill="#FFF7E8" stroke="#5E341E" strokeWidth="2" />
      </svg>
    );
  }
  if (hat === 'elf') {
    return (
      <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
        <path
          d="M7,22 C9,12 17,4 28,4 C25,11 25,16 27,22 Z"
          fill="#1E6B43"
          stroke="#144B2E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M5,23 L10,18 L14,22 L18,18 L22,22 L26,18 L30,23 L28,26 L7,26 Z"
          fill="#D62828"
          stroke="#5E341E"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="29" cy="5" r="3" fill="#FFCA3A" stroke="#8C5308" strokeWidth="1.8" />
      </svg>
    );
  }
  if (hat === 'beanie') {
    return (
      <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
        <circle cx="18" cy="6.5" r="3.8" fill="#FFF7E8" stroke="#5E341E" strokeWidth="2" />
        <path
          d="M7,21 C7,12 12,8.5 18,8.5 C24,8.5 29,12 29,21 Z"
          fill="#2B7BB9"
          stroke="#1D5685"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M14,9.5 L13,20 M22,9.5 L23,20" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="5" y="20" width="26" height="6" rx="3" fill="#FFF7E8" stroke="#5E341E" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
      <path
        d="M11,24 L11,14 M11,18 L6,14 M11,14 L8,7 M11,15 L14,10"
        fill="none"
        stroke="#7A4A2A"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25,24 L25,14 M25,18 L30,14 M25,14 L28,7 M25,15 L22,10"
        fill="none"
        stroke="#7A4A2A"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8,25 C12,22 24,22 28,25" fill="none" stroke="#D62828" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="18" cy="23.5" r="2.8" fill="#FFCA3A" stroke="#8C5308" strokeWidth="1.6" />
    </svg>
  );
}

export function DiceIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        fill="#FFF7E8"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="#D62828" />
      <circle cx="8.5" cy="15.5" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function UsersIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="9.5" cy="8.5" r="3.2" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M3.5 19c.6-3.1 2.9-4.8 6-4.8s5.4 1.7 6 4.8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16.8" cy="9.5" r="2.4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M17 14.6c2.1.4 3.5 1.8 4 4.1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BillboardIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="4" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      <path d="M7.5 16v4M16.5 16v4M7 10l3-2.5 3 2 4-3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SoundOnIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 9.5h4l5-4v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"
        fill="currentColor"
      />
      <path
        d="M16.5 8.5a4.8 4.8 0 0 1 0 7M19.2 6a8.3 8.3 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SoundOffIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 9.5h4l5-4v13l-5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"
        fill="currentColor"
        opacity="0.7"
      />
      <path
        d="M16.5 9.5l5 5M21.5 9.5l-5 5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CameraIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.3-2h4.4l1.3 2h2A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.2" stroke="currentColor" strokeWidth="2.1" />
    </svg>
  );
}

export function MicIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CloseIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 6.5l11 11M17.5 6.5l-11 11"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SettingsIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SendIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SparkleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z"
        fill="currentColor"
      />
    </svg>
  );
}
