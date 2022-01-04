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

export function createFreshEnvelope(): PersistedDraftEnvelope {
  return {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    currentStep: 0,
    idempotencyKey: `fg-idem-${createUuidV4()}`,
    updatedAt: new Date().toISOString(),
    values: { ...INITIAL_DRAFT_VALUES },
  };
}

export function loadDraft(storage: StorageLike | null | undefined): LoadedDraftResult {
  const fresh = createFreshEnvelope();
  if (!storage) {
    return { envelope: fresh, recoveredFromCorruption: false, hadSavedDraft: false };
  }

  let rawText: string | null = null;
  try {
    rawText = storage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return { envelope: fresh, recoveredFromCorruption: false, hadSavedDraft: false };
  }

  if (!rawText) {
    return { envelope: fresh, recoveredFromCorruption: false, hadSavedDraft: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage quota / security errors during quarantine
    }
    return { envelope: fresh, recoveredFromCorruption: true, hadSavedDraft: true };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed) || hasDangerousKeys(parsed)) {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    return { envelope: fresh, recoveredFromCorruption: true, hadSavedDraft: true };
  }

  const record = parsed as Record<string, unknown>;
  let recovered = false;

  if (record.schemaVersion !== DRAFT_SCHEMA_VERSION) {
    recovered = true;
