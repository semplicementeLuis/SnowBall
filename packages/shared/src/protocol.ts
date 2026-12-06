import { z } from 'zod';
import {
  ALLOWED_REACTIONS,
  AVATAR_COLORS,
  AVATAR_HATS,
  CHAT_MAX_LENGTH,
  NICKNAME_MAX_LENGTH,
} from './constants.js';
import { BillboardSlotSchema } from './billboards.js';

export const Vec3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

export const PlayerProfileSchema = z.object({
  nickname: z.string().min(1).max(NICKNAME_MAX_LENGTH),
  color: z.enum(AVATAR_COLORS),
  hat: z.enum(AVATAR_HATS),
});

export const PlayerStateSchema = z.object({
  id: z.string().min(1),
  profile: PlayerProfileSchema,
  position: Vec3Schema,
  rotationY: z.number().finite(),
});

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('join'),
    profile: PlayerProfileSchema,
  }),
  z.object({
    type: z.literal('move'),
    position: Vec3Schema,
    rotationY: z.number().finite(),
  }),
  z.object({
    type: z.literal('chat'),
    text: z.string().min(1).max(CHAT_MAX_LENGTH),
    isInterim: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('reaction'),
    emoji: z.enum(ALLOWED_REACTIONS),
  }),
  z.object({
    type: z.literal('snowball:throw'),
    origin: Vec3Schema,
    direction: Vec3Schema,
  }),
  z.object({
    type: z.literal('ping'),
    ts: z.number().finite().optional(),
  }),
]);

export const ServerMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('welcome'),
    playerId: z.string(),
    globeId: z.string(),
    spectator: z.boolean(),
    maxUsersPerGlobe: z.number().int().positive().optional(),
  }),
  z.object({
    type: z.literal('globe:state'),
    globeId: z.string(),
    players: z.array(PlayerStateSchema),
  }),
  z.object({
    type: z.literal('player:join'),
    player: PlayerStateSchema,
  }),
  z.object({
    type: z.literal('player:leave'),
    playerId: z.string(),
  }),
  z.object({
    type: z.literal('player:move'),
    playerId: z.string(),
    position: Vec3Schema,
    rotationY: z.number().finite(),
  }),
  z.object({
    type: z.literal('chat:msg'),
    playerId: z.string(),
    text: z.string().max(CHAT_MAX_LENGTH),
    isInterim: z.boolean().optional(),
    ts: z.number().finite(),
  }),
  z.object({
    type: z.literal('reaction'),
    playerId: z.string(),
    emoji: z.string().max(16),
  }),
  z.object({
    type: z.literal('snowball:throw'),
    playerId: z.string(),
    origin: Vec3Schema,
    direction: Vec3Schema,
    ts: z.number().finite(),
  }),
  z.object({
    type: z.literal('global:stats'),
    totalUsers: z.number().int().nonnegative(),
    activeGlobes: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('billboards:update'),
    slots: z.array(BillboardSlotSchema),
  }),
  z.object({
    type: z.literal('error'),
    code: z.string(),
    message: z.string(),
  }),
  z.object({
    type: z.literal('pong'),
    ts: z.number().finite(),
  }),
]);

export type Vec3 = z.infer<typeof Vec3Schema>;
export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
export type PlayerState = z.infer<typeof PlayerStateSchema>;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
