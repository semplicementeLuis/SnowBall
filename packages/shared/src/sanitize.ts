import { NICKNAME_MAX_LENGTH } from './constants.js';

/**
 * Strips ASCII control characters and angle brackets, collapses whitespace,
 * and trims the result to maxLength.
 */
export function sanitizeText(input: string, maxLength: number): string {
  // Remove control characters (0x00-0x1F, 0x7F) and angle brackets to prevent XSS
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (maxLength <= 0) {
    return '';
  }
  return cleaned.slice(0, maxLength);
}

/**
 * Sanitizes a user-supplied nickname.
 */
export function sanitizeNickname(input: string): string {
  return sanitizeText(input, NICKNAME_MAX_LENGTH);
}

/**
 * Validates that a URL string parses cleanly and uses https:.
 */
export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
