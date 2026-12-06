import {
  ALLOWED_REACTIONS,
  CHAT_MAX_LENGTH,
  type PlayerProfile,
} from '@snowglobe/shared';
import { type FormEvent, type RefObject, useState } from 'react';
import {
  type MinigameHudState,
  STAKE_OPTIONS,
  type StakeOption,
} from '../hooks/useMinigames';
import type { ChatFeedEntry } from '../hooks/useMultiplayer';
import type { CameraMode, QualityMode } from '../scene/SnowglobeStage';
import {
  SendIcon,
  SettingsIcon,
  SnowflakeEmblem,
  SparkleIcon,
  UsersIcon,
} from './FestiveOrnaments';
import { FestivePopover, HudButton, HudPill, SegmentedControl } from './FestiveUI';

const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const CAMERA_OPTIONS: ReadonlyArray<{ value: CameraMode; label: string }> = [
  { value: 'first-person', label: '1st' },
  { value: 'third-person', label: '3rd' },
  { value: 'orbit', label: 'Orbit' },
];

const QUALITY_OPTIONS: ReadonlyArray<{ value: QualityMode; label: string }> = [
  { value: 'eco', label: 'Eco' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'high', label: 'High' },
];

const SOUND_OPTIONS: ReadonlyArray<{ value: 'on' | 'off'; label: string }> = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

export function PlazaHud({
  profile,
  serverStatus,
  btcPrice,
  btcChange24hPct,
  btcDirection,
  connected,
  globeId,
  spectator,
  maxUsersPerGlobe,
  roster,
  mutedIds,
  onToggleMute,
  snowballHits,
  chatLog,
  chatInputRef,
  onChatFocusChange,
  onSendChat,
  onSendReaction,
  soundMuted,
  onSetSoundMuted,
  cameraMode,
  onSetCameraMode,
  qualityMode,
  onSetQualityMode,
  isPointerLocked,
  minigameHud,
  onSetStakeOption,
}: {
  profile: PlayerProfile;
  serverStatus: 'checking' | 'online' | 'offline';
  btcPrice: number | null;
  btcChange24hPct: number | null;
  btcDirection: 'up' | 'down' | 'flat';
  connected: boolean;
  globeId: string | null;
  spectator: boolean;
  maxUsersPerGlobe: number;
  roster: Array<{ id: string; profile: PlayerProfile }>;
  mutedIds: Set<string>;
  onToggleMute: (id: string) => void;
  snowballHits: number;
  chatLog: ChatFeedEntry[];
  chatInputRef: RefObject<HTMLInputElement | null>;
  onChatFocusChange: (focused: boolean) => void;
  onSendChat: (text: string) => void;
  onSendReaction: (emoji: string) => void;
  soundMuted: boolean;
  onSetSoundMuted: (muted: boolean) => void;
  cameraMode: CameraMode;
  onSetCameraMode: (mode: CameraMode) => void;
  qualityMode: QualityMode;
  onSetQualityMode: (mode: QualityMode) => void;
  isPointerLocked: boolean;
  minigameHud: MinigameHudState;
  onSetStakeOption: (option: StakeOption) => void;
}) {
  const [openMenu, setOpenMenu] = useState<'none' | 'roster' | 'settings'>('none');
  const [emotesOpen, setEmotesOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const globeNumber = globeId ? `#${globeId.replace('globe-', '')}` : '...';
  const globeCount = roster.length + (spectator ? 0 : 1);

  const statusDot =
    serverStatus === 'online'
      ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
      : serverStatus === 'offline'
        ? 'bg-rose-400 shadow-[0_0_6px_#fb7185]'
        : 'bg-amber-300 animate-pulse';

  const priceColor =
    btcDirection === 'up'
      ? 'text-[#6EE7B7]'
      : btcDirection === 'down'
        ? 'text-[#FDA4AF]'
        : 'text-[#FFE8A3]';

  const activeBet = minigameHud.activeBet;
  const liveBetPrice = minigameHud.currentPrice ?? activeBet?.entryPrice ?? null;
  const betStatus =
    activeBet && liveBetPrice !== null
      ? liveBetPrice === activeBet.entryPrice
        ? 'flat'
        : (activeBet.side === 'long' && liveBetPrice > activeBet.entryPrice) ||
            (activeBet.side === 'short' && liveBetPrice < activeBet.entryPrice)
          ? 'winning'
          : 'losing'
      : 'flat';

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (trimmed) {
      onSendChat(trimmed);
      setDraft('');
    }
    chatInputRef.current?.blur();
  };

  const visibleMessages = chatLog.filter((m) => !mutedIds.has(m.playerId)).slice(-4);

  return (
    <>
      {/* TOP-LEFT: Live BTC Ticker + SnowCoins Minigame Bar */}
      <div className="fixed left-3 top-3 z-30 flex flex-col items-start gap-2 sm:left-4 sm:top-4">
        <HudPill title={`Server: ${serverStatus}`} className="pointer-events-none">
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#8C5308] bg-[#F5B82E] text-[11px] font-black text-[#381E11]">
            ₿
          </span>
          <span className={`font-display text-sm font-bold tabular-nums ${priceColor}`}>
            {btcPrice !== null ? `$${priceFormatter.format(btcPrice)}` : '...'}
          </span>
          {btcChange24hPct !== null && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                btcChange24hPct >= 0
                  ? 'bg-[#14532D]/90 text-[#86EFAC]'
                  : 'bg-[#7F1D1D]/90 text-[#FECACA]'
              }`}
            >
              {btcChange24hPct >= 0 ? '+' : ''}
              {btcChange24hPct.toFixed(1)}%
            </span>
          )}
          <span className={`ml-0.5 inline-block h-2 w-2 rounded-full ${statusDot}`} />
        </HudPill>

        {/* SnowCoins Balance & Minigame Status */}
        <div className="flex flex-wrap items-center gap-1.5">
          <HudPill title="SnowCoins balance (step on Green/Red pads or hit Target!)">
            <span className="text-sm leading-none">🪙</span>
            <span className="font-display text-sm font-bold tabular-nums text-[#FFE8A3]">
              {priceFormatter.format(minigameHud.balance)}
            </span>

            {!activeBet && minigameHud.balance > 0 && (
              <div className="ml-1 flex items-center gap-0.5 border-l border-[#8C5A3C]/60 pl-1.5">
                {STAKE_OPTIONS.map((opt) => {
                  const selected = minigameHud.stakeOption === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSetStakeOption(opt);
                      }}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold transition ${
                        selected
                          ? 'bg-[#F5B82E] text-[#381E11]'
                          : 'text-[#F5E6CF]/80 hover:bg-[#5C331C] hover:text-[#FFF9F0]'
                      }`}
                      title={`Bet ${opt === 'all' ? 'All-In' : opt} SnowCoins`}
                    >
                      {opt === 'all' ? 'ALL' : opt}
                    </button>
                  );
                })}
              </div>
            )}

            {activeBet && (
              <div className="ml-1 flex items-center gap-1.5 border-l border-[#8C5A3C]/60 pl-2 text-[11px] font-extrabold tabular-nums">
                <span
                  className={`rounded-md px-1.5 py-0.5 ${
                    activeBet.side === 'long'
                      ? 'bg-[#14532D] text-[#86EFAC]'
                      : 'bg-[#7F1D1D] text-[#FECACA]'
                  }`}
                >
                  {activeBet.side === 'long' ? 'LONG ▲' : 'SHORT ▼'} {activeBet.stake}
                </span>
                <span
                  className={
                    betStatus === 'winning'
                      ? 'text-[#6EE7B7]'
                      : betStatus === 'losing'
                        ? 'text-[#FDA4AF]'
                        : 'text-[#FFE8A3]'
                  }
                >
                  {betStatus === 'winning' ? 'WINNING' : betStatus === 'losing' ? 'LOSING' : 'FLAT'}
                </span>
                <span className="text-[#FFF9F0]">{minigameHud.betRemainingSec ?? 0}s</span>
              </div>
            )}

            {!activeBet && minigameHud.resetRemainingSec !== null && (
              <span className="ml-1 rounded-md bg-[#7F1D1D]/90 px-1.5 py-0.5 text-[10px] font-extrabold text-[#FECACA] tabular-nums">
                Refill in {minigameHud.resetRemainingSec}s
              </span>
            )}
          </HudPill>

          {minigameHud.lastOutcome && (
            <div
              className={`pointer-events-none rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold shadow-md ${
                minigameHud.lastOutcome.type === 'win' ||
                minigameHud.lastOutcome.type === 'target' ||
                minigameHud.lastOutcome.type === 'reset'
                  ? 'border-[#4ade80] bg-[#14532D]/95 text-[#DCFCE7]'
                  : minigameHud.lastOutcome.type === 'loss'
                    ? 'border-[#f87171] bg-[#7F1D1D]/95 text-[#FEE2E2]'
                    : 'border-[#F5B82E] bg-[#3B1E10]/95 text-[#FFE8A3]'
              }`}
            >
              {minigameHud.lastOutcome.message}
            </div>
          )}
        </div>
      </div>

      {/* TOP-RIGHT: Minimal 3-item action cluster (Score, Players, Settings) */}
      <div className="fixed right-3 top-3 z-30 flex items-center gap-2 sm:right-4 sm:top-4">
        {/* Snowball Hits */}
        <HudPill title="Snowball hits" className="pointer-events-none px-2.5 tabular-nums">
          <SnowflakeEmblem className="h-4 w-4 text-[#7DD3FC]" />
          <span className="font-display text-sm font-bold text-[#FFF9F0]">{snowballHits}</span>
        </HudPill>

        {/* Players / Roster Popover */}
        <div className="relative">
          <HudButton
            active={openMenu === 'roster'}
            onClick={(e) => {
              e.currentTarget.blur();
              setOpenMenu((prev) => (prev === 'roster' ? 'none' : 'roster'));
            }}
            aria-label="Players in snowglobe"
          >
            <UsersIcon className="h-4 w-4 text-[#F5B82E]" />
            <span className="tabular-nums">
              {globeCount}/{maxUsersPerGlobe}
            </span>
          </HudButton>

          {openMenu === 'roster' && (
            <div className="absolute right-0 mt-2.5">
              <FestivePopover
                title={`Globe ${globeNumber} • Players`}
                onClose={() => setOpenMenu('none')}
                className="w-64"
              >
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {!spectator && (
                    <div className="flex items-center justify-between rounded-xl border border-[#D9BC96] bg-[#F5E6CF] px-2.5 py-1.5">
                      <span className="flex items-center gap-2 font-extrabold text-[#381E11]">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-[#5C331C]"
                          style={{ backgroundColor: profile.color }}
                        />
                        <span className="truncate">{profile.nickname}</span>
                      </span>
                      <span className="rounded-md bg-[#FFE6A3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#7A4605]">
                        You
                      </span>
                    </div>
                  )}

                  {roster.length === 0 ? (
                    <p className="py-3 text-center text-[11px] font-bold text-[#7C4E32]">
                      No other players here yet.
                    </p>
                  ) : (
                    roster.map((peer) => {
                      const isMuted = mutedIds.has(peer.id);
                      return (
                        <div
                          key={peer.id}
                          className="flex items-center justify-between rounded-xl border border-[#D9BC96] bg-[#F5E6CF]/70 px-2.5 py-1.5"
                        >
                          <span className="flex min-w-0 items-center gap-2 font-bold text-[#381E11]">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-[#5C331C]"
                              style={{ backgroundColor: peer.profile.color }}
                            />
                            <span className="truncate">{peer.profile.nickname}</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onToggleMute(peer.id);
                            }}
                            className={`ml-2 shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold transition ${
                              isMuted
                                ? 'border-[#8A1616] bg-[#D62828] text-[#FFF9F0]'
                                : 'border-[#8C5A3C] bg-[#FFF9F0] text-[#4A2511] hover:bg-[#FFE6A3]'
                            }`}
                          >
                            {isMuted ? 'Unmute' : 'Mute'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </FestivePopover>
            </div>
          )}
        </div>

        {/* Settings Popover */}
        <div className="relative">
          <HudButton
            active={openMenu === 'settings'}
            onClick={(e) => {
              e.currentTarget.blur();
              setOpenMenu((prev) => (prev === 'settings' ? 'none' : 'settings'));
            }}
            aria-label="Settings"
            title="Settings"
            className="w-10 !px-0"
          >
            <SettingsIcon className="h-4 w-4 text-[#FFF9F0]" />
          </HudButton>

          {openMenu === 'settings' && (
            <div className="absolute right-0 mt-2.5">
              <FestivePopover
                title="Settings"
                onClose={() => setOpenMenu('none')}
                className="w-64"
              >
                <div className="space-y-3">
                  {/* Camera */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                        Camera
                      </span>
                      <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#4A2511]">
                        C
                      </kbd>
                    </div>
                    <SegmentedControl
                      options={CAMERA_OPTIONS}
                      value={cameraMode}
                      onChange={onSetCameraMode}
                    />
                  </div>

                  {/* Sound */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                        Sound
                      </span>
                      <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#4A2511]">
                        M
                      </kbd>
                    </div>
                    <SegmentedControl
                      options={SOUND_OPTIONS}
                      value={soundMuted ? 'off' : 'on'}
                      onChange={(val) => onSetSoundMuted(val === 'off')}
                    />
                  </div>

                  {/* Graphics */}
                  <div>
                    <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                      Graphics
                    </span>
                    <SegmentedControl
                      options={QUALITY_OPTIONS}
                      value={qualityMode}
                      onChange={onSetQualityMode}
                    />
                  </div>

                  {/* Compact Controls Guide */}
                  <div className="border-t-2 border-[#EAD3B3] pt-2.5">
                    <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#7C4E32]">
                      Controls
                    </span>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] font-bold text-[#5C331C]">
                      <div className="flex items-center justify-between">
                        <span>Move</span>
                        <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#381E11]">
                          WASD
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Jump</span>
                        <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#381E11]">
                          Space
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Throw</span>
                        <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#381E11]">
                          Click / F
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Chat</span>
                        <kbd className="rounded bg-[#EAD3B3] px-1.5 py-0.5 text-[10px] font-black text-[#381E11]">
                          Enter
                        </kbd>
                      </div>
                    </div>
                  </div>
                </div>
              </FestivePopover>
            </div>
          )}
        </div>
      </div>

      {/* TOP-CENTER: Contextual Status Notices only */}
      {!connected && globeId !== null && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border-2 border-[#D62828] bg-[#22120A]/90 px-4 py-1.5 text-xs font-extrabold text-[#FECACA] shadow-[0_4px_0_rgba(18,8,4,0.7)] backdrop-blur-md">
          Reconnecting to snowglobe...
        </div>
      )}

      {spectator && connected && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border-2 border-[#F5B82E] bg-[#22120A]/90 px-4 py-1.5 text-xs font-extrabold text-[#FFE8A3] shadow-[0_4px_0_rgba(18,8,4,0.7)] backdrop-blur-md">
          Spectator Mode — all snowglobes are full
        </div>
      )}

      {/* BOTTOM-LEFT: Compact Chat Feed & Minimal Input Pill */}
      {!spectator && (
        <div className="fixed bottom-3 left-3 z-30 flex w-[calc(100%-1.5rem)] max-w-xs flex-col gap-2 sm:bottom-4 sm:left-4 sm:max-w-sm">
          {/* Floating recent chat bubbles */}
          {visibleMessages.length > 0 && (
            <div className="pointer-events-none flex max-h-32 flex-col gap-1.5 overflow-hidden">
              {visibleMessages.map((m) => (
                <div
                  key={m.id}
                  className="animate-pop-in self-start rounded-2xl border-2 border-[#5C331C] bg-[#FFF9F0]/95 px-3 py-1 text-xs font-bold text-[#381E11] shadow-[0_3px_0_rgba(56,30,17,0.75)]"
                >
                  <span
                    className={`mr-1.5 font-extrabold ${
                      m.isSelf ? 'text-[#B91C1C]' : 'text-[#1F7A4C]'
                    }`}
                  >
                    {m.nickname}
                  </span>
                  <span>{m.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Expandable festive reactions tray */}
          {emotesOpen && (
            <div className="animate-pop-in flex w-fit items-center gap-1 rounded-2xl border-2 border-[#E8B86D]/70 bg-[#22120A]/90 p-1.5 shadow-[0_4px_0_rgba(18,8,4,0.75)] backdrop-blur-md">
              {ALLOWED_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSendReaction(emoji);
                    setEmotesOpen(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#381E11]/80 text-base transition hover:scale-110 hover:bg-[#5C331C] active:scale-95"
                  title={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Minimal Frosted Cocoa Chat Bar */}
          <form
            onSubmit={handleChatSubmit}
            className="flex h-11 items-center gap-1.5 rounded-2xl border-2 border-[#E8B86D]/60 bg-[#22120A]/85 px-1.5 shadow-[0_4px_0_rgba(18,8,4,0.72),0_8px_20px_rgba(0,0,0,0.28)] backdrop-blur-md focus-within:border-[#F5B82E]"
          >
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setEmotesOpen((prev) => !prev);
              }}
              title="Reactions"
              aria-label="Toggle reactions"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                emotesOpen
                  ? 'bg-[#F5B82E] text-[#381E11]'
                  : 'text-[#F5B82E] hover:bg-[#381E11]'
              }`}
            >
              <SparkleIcon className="h-4 w-4" />
            </button>

            <input
              ref={chatInputRef}
              type="text"
              value={draft}
              maxLength={CHAT_MAX_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={() => onChatFocusChange(true)}
              onBlur={() => onChatFocusChange(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.blur();
                }
              }}
              placeholder="Press Enter to chat..."
              className="min-w-0 flex-1 bg-transparent px-1.5 text-xs font-bold text-[#FFF9F0] placeholder-[#D9BC96]/70 outline-none"
            />

            <button
              type="submit"
              onClick={(e) => e.currentTarget.blur()}
              aria-label="Send message"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                draft.trim().length > 0
                  ? 'bg-[#D62828] text-[#FFF9F0] shadow-[0_2px_0_#7A1414] hover:bg-[#E03535]'
                  : 'text-[#D9BC96]/70 hover:bg-[#381E11] hover:text-[#FFF9F0]'
              }`}
            >
              <SendIcon className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* BOTTOM-RIGHT: Subtle 1-line pointer hint only when unlocked on desktop */}
      {!isPointerLocked && cameraMode !== 'orbit' && !spectator && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-20 hidden items-center gap-2 rounded-full border border-[#E8B86D]/45 bg-[#22120A]/75 px-3.5 py-1.5 text-[11px] font-bold text-[#FDECC8]/90 backdrop-blur-md sm:flex">
          <span>Click scene to look</span>
          <span className="opacity-45">•</span>
          <span>WASD move</span>
          <span className="opacity-45">•</span>
          <span>F snowball</span>
        </div>
      )}
    </>
  );
}
