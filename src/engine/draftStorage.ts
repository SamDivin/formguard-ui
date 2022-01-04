import {
  ENTERPRISE_CATEGORIES,
  INITIAL_DRAFT_VALUES,
  RWANDA_PROVINCES,
  SETTLEMENT_RAILS,
  SUPPORTED_LOCALES,
  hasDangerousKeys,
  type OnboardingDraftValues,
} from '../shared/schemas.js';

export const DRAFT_STORAGE_KEY = 'formguard.onboarding.draft.v1';
export const DRAFT_SCHEMA_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistedDraftEnvelope {
  schemaVersion: number;
  currentStep: number;
  idempotencyKey: string;
  updatedAt: string;
  values: OnboardingDraftValues;
}

export interface LoadedDraftResult {
  envelope: PersistedDraftEnvelope;
  recoveredFromCorruption: boolean;
  hadSavedDraft: boolean;
}

export function createUuidV4(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function sanitizeString(raw: unknown, fallback: string, maxLen = 160): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').slice(0, maxLen);
  return cleaned;
}

function isOneOf<T extends string>(val: unknown, allowed: readonly T[]): val is T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val);
}
