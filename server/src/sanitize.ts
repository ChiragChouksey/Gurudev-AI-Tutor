import crypto from 'node:crypto';
import { LanguageCode } from './types.js';

const SUPPORTED_LANGUAGES = new Set<LanguageCode>(['en', 'hi', 'hinglish', 'mr']);

/**
 * Strip HTML/control characters and normalize whitespace before persisting user text.
 */
export function sanitizeText(raw: unknown, maxLen = 2000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Validate and normalize a mobile number (10-digit Indian mobile or E.164 +[country][number]).
 * Returns normalized `+...` string or null if invalid.
 */
export function normalizeMobile(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return null;
}

export function maskMobile(mobile: string): string {
  if (mobile.length <= 4) return '****';
  return `${mobile.slice(0, 3)}****${mobile.slice(-4)}`;
}

export function sanitizeLanguage(raw: unknown): LanguageCode {
  if (typeof raw === 'string' && SUPPORTED_LANGUAGES.has(raw as LanguageCode)) {
    return raw as LanguageCode;
  }
  return 'en';
}

export function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}
