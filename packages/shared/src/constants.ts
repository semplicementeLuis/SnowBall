export const GLOBE_RADIUS = 20;
export const PLAYER_BOUNDARY_RADIUS = 18.8;

export const DEFAULT_MAX_USERS_PER_GLOBE = 14;
export const DEFAULT_MAX_GLOBES = 50;
export const DEFAULT_MAX_SPECTATORS = 300;
export const DEFAULT_MAX_TOTAL_CONNECTIONS = 1000;
export const DEFAULT_MAX_CONNECTIONS_PER_IP = 6;

export const ALLOWED_REACTIONS = ['🚀', '🎄', '❄️', '💎'] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];

export const PROXIMITY_CHAT_RADIUS = 14;
export const PROXIMITY_AUDIO_FULL_RADIUS = 3;
export const PROXIMITY_AUDIO_MAX_RADIUS = 12;

export const CHAT_MAX_LENGTH = 120;
export const NICKNAME_MAX_LENGTH = 20;

export const SNOWBALL_COOLDOWN_MS = 600;
export const BILLBOARD_SLOTS_COUNT = 6;

export const AVATAR_COLORS = [
  '#E63946', // Festive Red
  '#2A9D8F', // Pine Teal
  '#F4A261', // Bitcoin Gold
  '#457B9D', // Frost Blue
  '#8338EC', // Candy Plum
  '#52B788', // Mint Holly
] as const;

export const AVATAR_HATS = ['santa', 'elf', 'beanie', 'antlers'] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];
export type AvatarHat = (typeof AVATAR_HATS)[number];
