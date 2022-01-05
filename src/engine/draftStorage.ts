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
  }

  let currentStep = 0;
  if (typeof record.currentStep === 'number' && Number.isInteger(record.currentStep)) {
    if (record.currentStep < 0 || record.currentStep > 3) {
      recovered = true;
      currentStep = Math.max(0, Math.min(3, record.currentStep));
    } else {
      currentStep = record.currentStep;
    }
  } else {
    recovered = true;
  }

  const idempotencyKey =
    typeof record.idempotencyKey === 'string' &&
    /^[a-zA-Z0-9_-]{16,128}$/.test(record.idempotencyKey)
      ? record.idempotencyKey
      : ((recovered = true), fresh.idempotencyKey);

  const rawValues =
    record.values && typeof record.values === 'object' && !Array.isArray(record.values)
      ? (record.values as Record<string, unknown>)
      : ((recovered = true), {});

  const salvagedValues: OnboardingDraftValues = {
    applicantFullName: sanitizeString(rawValues.applicantFullName, INITIAL_DRAFT_VALUES.applicantFullName),
    nationalId: sanitizeString(rawValues.nationalId, INITIAL_DRAFT_VALUES.nationalId, 16),
    phoneE164: sanitizeString(rawValues.phoneE164, INITIAL_DRAFT_VALUES.phoneE164, 16),
    preferredLocale: isOneOf(rawValues.preferredLocale, SUPPORTED_LOCALES)
      ? rawValues.preferredLocale
      : INITIAL_DRAFT_VALUES.preferredLocale,
    enterpriseName: sanitizeString(rawValues.enterpriseName, INITIAL_DRAFT_VALUES.enterpriseName),
    enterpriseCategory: isOneOf(rawValues.enterpriseCategory, ENTERPRISE_CATEGORIES)
      ? rawValues.enterpriseCategory
      : INITIAL_DRAFT_VALUES.enterpriseCategory,
    province: isOneOf(rawValues.province, RWANDA_PROVINCES)
      ? rawValues.province
      : INITIAL_DRAFT_VALUES.province,
    district: sanitizeString(rawValues.district, INITIAL_DRAFT_VALUES.district, 60),
    sector: sanitizeString(rawValues.sector, INITIAL_DRAFT_VALUES.sector, 60),
    monthlyTurnoverRwf: sanitizeString(
      rawValues.monthlyTurnoverRwf,
      INITIAL_DRAFT_VALUES.monthlyTurnoverRwf,
      16
    ),
    rraTin: sanitizeString(rawValues.rraTin, INITIAL_DRAFT_VALUES.rraTin, 9),
    settlementRail: isOneOf(rawValues.settlementRail, SETTLEMENT_RAILS)
      ? rawValues.settlementRail
      : INITIAL_DRAFT_VALUES.settlementRail,
    settlementAccount: sanitizeString(
      rawValues.settlementAccount,
      INITIAL_DRAFT_VALUES.settlementAccount,
      34
    ),
    confirmAccuracy: typeof rawValues.confirmAccuracy === 'boolean' ? rawValues.confirmAccuracy : false,
    consentAuditLedger:
      typeof rawValues.consentAuditLedger === 'boolean' ? rawValues.consentAuditLedger : false,
  };

  const envelope: PersistedDraftEnvelope = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    currentStep,
    idempotencyKey,
    updatedAt:
      typeof record.updatedAt === 'string' && !Number.isNaN(Date.parse(record.updatedAt))
        ? record.updatedAt
        : fresh.updatedAt,
    values: salvagedValues,
  };

  if (recovered) {
    saveDraft(storage, envelope);
  }

  return { envelope, recoveredFromCorruption: recovered, hadSavedDraft: true };
}

export function saveDraft(
  storage: StorageLike | null | undefined,
  envelope: PersistedDraftEnvelope
): boolean {
  if (!storage) return false;
  try {
    const next: PersistedDraftEnvelope = {
      ...envelope,
      schemaVersion: DRAFT_SCHEMA_VERSION,
      currentStep: Math.max(0, Math.min(3, envelope.currentStep)),
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(storage: StorageLike | null | undefined): PersistedDraftEnvelope {
  if (storage) {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return createFreshEnvelope();
}
