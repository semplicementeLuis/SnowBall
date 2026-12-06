import { z } from 'zod';
import { BILLBOARD_SLOTS_COUNT } from './constants.js';
import { isSafeHttpsUrl } from './sanitize.js';

export const BillboardSlotSchema = z.object({
  slotId: z.number().int().min(1).max(BILLBOARD_SLOTS_COUNT),
  status: z.enum(['empty', 'active']),
  title: z.string().max(40).optional(),
  tagline: z.string().max(80).optional(),
  imageUrl: z.string().refine(isSafeHttpsUrl, 'Must be a valid https:// URL').optional(),
  targetUrl: z.string().refine(isSafeHttpsUrl, 'Must be a valid https:// URL').optional(),
  expiresAt: z.string().datetime().optional(),
});

export const BillboardsConfigSchema = z
  .array(BillboardSlotSchema)
  .length(BILLBOARD_SLOTS_COUNT);

export type BillboardSlot = z.infer<typeof BillboardSlotSchema>;
export type BillboardsConfig = z.infer<typeof BillboardsConfigSchema>;
