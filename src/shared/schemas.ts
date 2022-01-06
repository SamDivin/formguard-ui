import { z } from 'zod';

export const SUPPORTED_LOCALES = ['en', 'rw', 'fr'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const ENTERPRISE_CATEGORIES = [
  'INDIVIDUAL_MERCHANT',
  'IKIMINA_COOPERATIVE',
  'AGRIBUSINESS_SME',
] as const;
export type EnterpriseCategory = (typeof ENTERPRISE_CATEGORIES)[number];

export const RWANDA_PROVINCES = [
  'Kigali City',
  'Northern Province',
  'Southern Province',
  'Eastern Province',
  'Western Province',
] as const;
export type RwandaProvince = (typeof RWANDA_PROVINCES)[number];

export const SETTLEMENT_RAILS = [
  'MTN_MOMO',
  'AIRTEL_MONEY',
  'BK_RWANDA',
  'EQUITY_RWANDA',
] as const;
export type SettlementRail = (typeof SETTLEMENT_RAILS)[number];

const SAFE_TEXT_REGEX = /^[^\u0000-\u001F\u007F<>]+$/;

/**
 * Recursively inspects parsed JSON objects (including non-enumerable or prototype keys
 * produced via JSON.parse('{"__proto__": ...}')) to block prototype pollution vectors.
 */
export function hasDangerousKeys(input: unknown, depth = 0): boolean {
  if (depth > 12) return true;
  if (input === null || typeof input !== 'object') return false;

  if (Array.isArray(input)) {
    return input.some((item) => hasDangerousKeys(item, depth + 1));
  }

  const record = input as Record<string, unknown>;
  const ownNames = Object.getOwnPropertyNames(record);
  for (const key of ownNames) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasDangerousKeys(record[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export const ApplicantStepSchema = z
  .object({
    applicantFullName: z
      .string()
      .trim()
      .min(3, 'ERR_FULL_NAME_SHORT')
      .max(120, 'ERR_FULL_NAME_LONG')
      .regex(SAFE_TEXT_REGEX, 'ERR_UNSAFE_CHARS'),
    nationalId: z
      .string()
      .trim()
      .regex(/^1(19[0-9]{2}|200[0-8])[78][0-9]{10}$/, 'ERR_INVALID_NID'),
    phoneE164: z
      .string()
      .trim()
      .regex(/^\+2507[2389][0-9]{7}$/, 'ERR_INVALID_RW_PHONE'),
    preferredLocale: z.enum(SUPPORTED_LOCALES, {
      errorMap: () => ({ message: 'ERR_INVALID_LOCALE' }),
    }),
  })
  .strict();
