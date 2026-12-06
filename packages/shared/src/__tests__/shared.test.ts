import { describe, expect, it } from 'vitest';
import {
  ALLOWED_REACTIONS,
  AVATAR_COLORS,
  ClientMessageSchema,
  isSafeHttpsUrl,
  sanitizeNickname,
  sanitizeText,
} from '../index.js';

describe('@snowglobe/shared validation & sanitization', () => {
  it('strips control characters, angle brackets, and clamps length', () => {
    const dirty = '  <script>\u0000alert(1)</script>\n  hello   world!  ';
    expect(sanitizeText(dirty, 30)).toBe('scriptalert(1)/script hello wo');
    expect(sanitizeNickname('<Satoshi>\u0007   Elf')).toBe('Satoshi Elf');
    expect(sanitizeText('abc', 0)).toBe('');
  });

  it('allows only https URLs in isSafeHttpsUrl', () => {
    expect(isSafeHttpsUrl('https://buy.stripe.com/test_123')).toBe(true);
    expect(isSafeHttpsUrl('http://insecure.example.com')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('not a url')).toBe(false);
  });

  it('rejects NaN, Infinity, oversized text, and invalid hats/colors in ClientMessageSchema', () => {
    expect(
      ClientMessageSchema.safeParse({
        type: 'move',
        position: { x: Number.NaN, y: 0, z: 0 },
        rotationY: 0,
      }).success,
    ).toBe(false);

    expect(
      ClientMessageSchema.safeParse({
        type: 'move',
        position: { x: 0, y: Number.POSITIVE_INFINITY, z: 0 },
        rotationY: 0,
      }).success,
    ).toBe(false);

    expect(
      ClientMessageSchema.safeParse({
        type: 'join',
        profile: { nickname: 'Elf', color: '#000000', hat: 'santa' },
      }).success,
    ).toBe(false);

    expect(
      ClientMessageSchema.safeParse({
        type: 'join',
        profile: { nickname: 'Elf', color: AVATAR_COLORS[0], hat: 'crown' },
      }).success,
    ).toBe(false);

    expect(
      ClientMessageSchema.safeParse({
        type: 'chat',
        text: 'a'.repeat(121),
      }).success,
    ).toBe(false);
  });

  it('locks reactions to ALLOWED_REACTIONS allowlist', () => {
    for (const emoji of ALLOWED_REACTIONS) {
      expect(ClientMessageSchema.safeParse({ type: 'reaction', emoji }).success).toBe(true);
    }
    expect(ClientMessageSchema.safeParse({ type: 'reaction', emoji: '💩' }).success).toBe(false);
    expect(
      ClientMessageSchema.safeParse({ type: 'reaction', emoji: '<script>' }).success,
    ).toBe(false);
  });
});
