import { readFile, stat } from 'node:fs/promises';
import { BillboardsConfigSchema, type BillboardSlot } from '@snowglobe/shared';

export class BillboardCache {
  private cachedSlots: BillboardSlot[] | null = null;
  private cachedMtimeMs = -1;
  private lastCheckedAt = 0;

  constructor(
    private readonly filePath: string,
    private readonly ttlMs = 15_000,
  ) {}

  async getSlots(): Promise<BillboardSlot[]> {
    const now = Date.now();
    if (this.cachedSlots && now - this.lastCheckedAt < this.ttlMs) {
      return this.normalizeExpired(this.cachedSlots, now);
    }

    try {
      const fileStat = await stat(this.filePath);
      this.lastCheckedAt = now;
      if (this.cachedSlots && fileStat.mtimeMs === this.cachedMtimeMs) {
        return this.normalizeExpired(this.cachedSlots, now);
      }

      const raw = await readFile(this.filePath, 'utf8');
      const parsedJson: unknown = JSON.parse(raw);
      const slots = BillboardsConfigSchema.parse(parsedJson);
      this.cachedSlots = slots;
      this.cachedMtimeMs = fileStat.mtimeMs;
      return this.normalizeExpired(slots, now);
    } catch (err) {
      if (this.cachedSlots) {
        this.lastCheckedAt = now;
        return this.normalizeExpired(this.cachedSlots, now);
      }
      throw err;
    }
  }

  private normalizeExpired(slots: BillboardSlot[], nowMs: number): BillboardSlot[] {
    return slots.map((slot) => {
      if (slot.status === 'active' && slot.expiresAt) {
        const exp = Date.parse(slot.expiresAt);
        if (Number.isFinite(exp) && exp <= nowMs) {
          return { slotId: slot.slotId, status: 'empty' };
        }
      }
      return slot;
    });
  }
}
