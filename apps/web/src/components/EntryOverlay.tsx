import {
  AVATAR_COLORS,
  AVATAR_HATS,
  NICKNAME_MAX_LENGTH,
  sanitizeNickname,
  type AvatarColor,
  type AvatarHat,
  type PlayerProfile,
} from '@snowglobe/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';
import { DiceIcon, HatIcon } from './FestiveOrnaments';
import { FestiveButton, FestiveCard } from './FestiveUI';

const STORAGE_KEY = 'snowglobe_profile_v1';

const CRYPTO_XMAS_NAMES = [
  'SatoshiElf',
  'DiamondSanta',
  'HodlSnowman',
  'FrostWhale',
  'CandyBull',
  'BitReindeer',
  'MoonElf',
  'GingerHodl',
  'SleighSatoshi',
  'CocoaWhale',
  'JingleBull',
  'TinselMiner',
] as const;

const HAT_LABELS: Record<AvatarHat, string> = {
  santa: 'Santa',
  elf: 'Elf',
  beanie: 'Beanie',
  antlers: 'Antlers',
};

function randomName(): string {
  return CRYPTO_XMAS_NAMES[Math.floor(Math.random() * CRYPTO_XMAS_NAMES.length)] ?? 'SatoshiElf';
}

function loadSavedProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const nick = sanitizeNickname(parsed.nickname ?? '') || randomName();
      const color = (AVATAR_COLORS as readonly string[]).includes(parsed.color ?? '')
        ? (parsed.color as AvatarColor)
        : AVATAR_COLORS[0];
      const hat = (AVATAR_HATS as readonly string[]).includes(parsed.hat ?? '')
        ? (parsed.hat as AvatarHat)
        : 'santa';
      return { nickname: nick, color, hat };
    }
  } catch {
    // ignore storage errors
  }

  return {
    nickname: randomName(),
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? AVATAR_COLORS[0],
    hat: AVATAR_HATS[Math.floor(Math.random() * AVATAR_HATS.length)] ?? 'santa',
  };
}

export function EntryOverlay({
  onEnter,
}: {
  onEnter: (profile: PlayerProfile) => void;
}) {
  const [initial] = useState(loadSavedProfile);
  const [nickname, setNickname] = useState(initial.nickname);
  const [color, setColor] = useState<AvatarColor>(initial.color);
  const [hat, setHat] = useState<AvatarHat>(initial.hat);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/stats', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { totalUsers?: number } | null) => {
        if (data && typeof data.totalUsers === 'number') {
          setOnlineCount(data.totalUsers);
        }
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeNickname(nickname) || randomName();
    const profile: PlayerProfile = { nickname: clean, color, hat };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
    onEnter(profile);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#091329]/45 p-4 backdrop-blur-[2px]">
      <FestiveCard className="w-full max-w-[620px]" hollyPosition="right">
        <form onSubmit={handleSubmit} className="px-6 pb-6 pt-2">
          {/* Header */}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-[#381E11]">
                BTC Snowglobe
              </h1>
              <p className="text-xs font-bold text-[#7C4E32]">
                Pick your festive look and jump in
              </p>
            </div>
            {onlineCount !== null && (
              <div className="flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[#1F7A4C] bg-[#DCF4E6] px-3 py-1 text-[11px] font-extrabold text-[#134F31] shadow-[0_2px_0_#134F31]">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                <span>{onlineCount} online</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[215px_1fr]">
            {/* Left: Interactive 3D Avatar Preview */}
            <div className="relative flex h-52 flex-col overflow-hidden rounded-2xl border-[3px] border-[#5C331C] bg-gradient-to-b from-[#0E1E42] via-[#1A3466] to-[#2B4E85] shadow-[inset_0_2px_14px_rgba(0,0,0,0.45),0_4px_0_#381E11] sm:h-auto sm:min-h-[280px]">
              <AvatarPreviewCanvas profile={{ nickname, color, hat }} />
              <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#E8B86D]/60 bg-[#22120A]/85 px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFF9F0]">
                Drag to spin
              </div>
            </div>

            {/* Right: Minimal Customization */}
            <div className="flex flex-col justify-between gap-4">
              <div className="space-y-4">
                {/* Nickname */}
                <div>
                  <label
                    htmlFor="snowglobe-nickname"
                    className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]"
                  >
                    Name
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="snowglobe-nickname"
                      type="text"
                      value={nickname}
                      maxLength={NICKNAME_MAX_LENGTH}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="SatoshiElf"
                      className="w-full rounded-xl border-2 border-[#8C5A3C] bg-[#F5E6CF] px-3.5 py-2 text-sm font-extrabold text-[#381E11] placeholder-[#9B7152] outline-none transition focus:border-[#D62828] focus:bg-[#FFFDF8]"
                    />
                    <FestiveButton
                      type="button"
                      variant="cream"
                      onClick={() => setNickname(randomName())}
                      title="Random name"
                      aria-label="Random festive name"
                      className="shrink-0 !rounded-xl px-3 py-2"
                    >
                      <DiceIcon className="h-5 w-5 text-[#4A2511]" />
                    </FestiveButton>
                  </div>
                </div>

                {/* Coat Color */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                    Coat
                  </span>
                  <div className="flex items-center gap-2.5">
                    {AVATAR_COLORS.map((c) => {
                      const selected = color === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          aria-label={`Select color ${c}`}
                          className={`relative h-8 w-8 rounded-full border-2 transition ${
                            selected
                              ? 'scale-110 border-[#381E11] ring-2 ring-[#F5B82E] ring-offset-2 ring-offset-[#FFF9F0] shadow-[0_3px_0_#381E11]'
                              : 'border-[#5C331C]/50 opacity-85 hover:scale-105 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        >
                          <span className="pointer-events-none absolute left-1.5 top-1 h-2 w-2 rounded-full bg-white/60" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hat */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                    Hat
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {AVATAR_HATS.map((h) => {
                      const selected = hat === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setHat(h)}
                          className={`toy-gloss flex flex-col items-center gap-1 rounded-xl border-2 px-1.5 py-2 text-[11px] font-extrabold transition active:translate-y-[1px] ${
                            selected
                              ? 'border-[#B45309] bg-[#FFE6A3] text-[#381E11] shadow-[0_3px_0_#92400E]'
                              : 'border-[#D9BC96] bg-[#F5E6CF] text-[#5C331C] shadow-[0_2px_0_#B38B61] hover:bg-[#FCF1DF]'
                          }`}
                        >
                          <HatIcon hat={h} className="h-6 w-6" />
                          <span>{HAT_LABELS[h]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <FestiveButton type="submit" variant="primary" className="w-full py-3 text-base">
                Play
              </FestiveButton>
            </div>
          </div>
        </form>
      </FestiveCard>
    </div>
  );
}
