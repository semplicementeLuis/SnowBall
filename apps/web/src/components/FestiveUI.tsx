import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { CloseIcon, HollySprig, IcingDripCap } from './FestiveOrnaments';

/**
 * Shared Frosted Snow-Cream card used for all modals, entry, and error screens.
 * Guarantees 100% visual coherence across every page and overlay.
 */
export function FestiveCard({
  children,
  className = '',
  hollyPosition = 'right',
}: {
  children: ReactNode;
  className?: string;
  hollyPosition?: 'left' | 'right' | 'none';
}) {
  return (
    <div
      className={`parchment-dots animate-pop-in relative rounded-[28px] border-[3px] border-[#5C331C] bg-[#FFF9F0] text-[#381E11] shadow-[0_7px_0_#381E11,0_24px_56px_rgba(6,14,34,0.68)] ${className}`}
    >
      <div className="overflow-hidden rounded-t-[25px]">
        <IcingDripCap />
      </div>

      {hollyPosition === 'right' && (
        <HollySprig className="absolute -right-3.5 -top-3.5 z-10 h-10 w-11 rotate-12 drop-shadow-[0_2px_0_rgba(56,30,17,0.3)]" />
      )}
      {hollyPosition === 'left' && (
        <HollySprig className="absolute -left-3.5 -top-3.5 z-10 h-10 w-11 -rotate-12 drop-shadow-[0_2px_0_rgba(56,30,17,0.3)]" />
      )}

      {children}
    </div>
  );
}

/**
 * Shared compact popover shell (Roster, Settings) matching FestiveCard.
 */
export function FestivePopover({
  title,
  onClose,
  children,
  className = 'w-68',
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`parchment-dots animate-pop-in overflow-hidden rounded-3xl border-[3px] border-[#5C331C] bg-[#FFF9F0] text-xs text-[#381E11] shadow-[0_6px_0_#381E11,0_16px_36px_rgba(6,14,34,0.5)] ${className}`}
    >
      <div className="candy-ribbon h-2 w-full border-b-2 border-[#5C331C]" />
      <div className="p-3.5">
        <div className="mb-3 flex items-center justify-between border-b-2 border-[#EAD3B3] pb-2">
          <span className="font-display text-sm font-bold text-[#381E11]">{title}</span>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label={`Close ${title}`}
            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#8C5A3C] bg-[#F5E6CF] text-[#4A2511] transition hover:bg-[#FFE6A3]"
          >
            <CloseIcon className="h-3 w-3" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

type ButtonVariant = 'primary' | 'gold' | 'cream';

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary:
    'border-[#8A1616] bg-[#D62828] text-[#FFF9F0] shadow-[0_4px_0_#7A1414] hover:bg-[#E03535] active:translate-y-[2px] active:shadow-[0_2px_0_#7A1414]',
  gold: 'border-[#8C5308] bg-[#F5B82E] text-[#381E11] shadow-[0_4px_0_#7A4605] hover:bg-[#FFC745] active:translate-y-[2px] active:shadow-[0_2px_0_#7A4605]',
  cream:
    'border-[#5C331C] bg-[#F5E6CF] text-[#381E11] shadow-[0_3px_0_#5C331C] hover:bg-[#FFE6A3] active:translate-y-[2px] active:shadow-[0_1px_0_#5C331C]',
};

export function FestiveButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      {...props}
      className={`font-display toy-gloss inline-flex items-center justify-center gap-2 rounded-2xl border-2 font-bold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_STYLES[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Unified floating HUD container (Frosted Cocoa Glass with Warm Gold trim).
 */
export function HudPill({
  children,
  className = '',
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div
      title={title}
      className={`flex h-10 items-center gap-2 rounded-2xl border-2 border-[#E8B86D]/60 bg-[#22120A]/85 px-3 text-xs font-extrabold text-[#FFF9F0] shadow-[0_4px_0_rgba(18,8,4,0.72),0_8px_20px_rgba(0,0,0,0.28)] backdrop-blur-md ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Unified interactive floating HUD button matching HudPill height & tactile feel.
 */
export function HudButton({
  active = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl border-2 px-3 text-xs font-extrabold shadow-[0_4px_0_rgba(18,8,4,0.72),0_8px_20px_rgba(0,0,0,0.25)] backdrop-blur-md transition active:translate-y-[2px] active:shadow-[0_2px_0_rgba(18,8,4,0.72)] ${
        active
          ? 'border-[#F5B82E] bg-[#4A2511]/95 text-[#FFE8A3]'
          : 'border-[#E8B86D]/60 bg-[#22120A]/85 text-[#FFF9F0] hover:border-[#F5B82E] hover:bg-[#381E11]/90'
      } ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Compact segmented control for Settings popover (Camera, Quality, Sound).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-xl border-2 border-[#D9BC96] bg-[#F5E6CF] p-1">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChange(opt.value);
            }}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition ${
              selected
                ? 'bg-[#D62828] text-[#FFF9F0] shadow-[0_2px_0_#7A1414]'
                : 'text-[#5C331C] hover:bg-[#FFF9F0]/70'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
