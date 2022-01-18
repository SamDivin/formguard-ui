import { describe, expect, it } from 'vitest';
import {
  DRAFT_STORAGE_KEY,
  clearDraft,
  createFreshEnvelope,
  loadDraft,
  saveDraft,
  type StorageLike,
} from '../src/engine/draftStorage.js';
import { DICTIONARIES } from '../src/shared/i18n.js';
import { SUPPORTED_LOCALES, validateWizardStep } from '../src/shared/schemas.js';

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('FormGuard DraftStorageEngine & Wizard Step Invariants', () => {
  it('persists and restores draft state across simulated browser refreshes', () => {
    const storage = new MemoryStorage();
    const draft = createFreshEnvelope();
    draft.currentStep = 2;
    draft.values.applicantFullName = 'Habimana Jean Paul';
    draft.values.nationalId = '1199080012345678';
    draft.values.enterpriseName = 'Kigali Agro Supply';

    expect(saveDraft(storage, draft)).toBe(true);

    const loaded = loadDraft(storage);
    expect(loaded.hadSavedDraft).toBe(true);
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.envelope.currentStep).toBe(2);
    expect(loaded.envelope.idempotencyKey).toBe(draft.idempotencyKey);
    expect(loaded.envelope.values.applicantFullName).toBe('Habimana Jean Paul');
    expect(loaded.envelope.values.enterpriseName).toBe('Kigali Agro Supply');
  });

  it('quarantines truncated/corrupted JSON in localStorage without crashing', () => {
    const storage = new MemoryStorage();
    storage.setItem(DRAFT_STORAGE_KEY, '{"schemaVersion":1,"currentStep":2,"values":{"applicant');

    const loaded = loadDraft(storage);
    expect(loaded.hadSavedDraft).toBe(true);
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(loaded.envelope.currentStep).toBe(0);
    expect(storage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('clamps tampered out-of-bounds step indices and strips XSS angle brackets from draft fields', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        currentStep: 99,
        idempotencyKey: 'short',
        values: {
          applicantFullName: 'Uwase<script>alert(1)</script> Marie',
          preferredLocale: 'rw',
        },
      })
    );

    const loaded = loadDraft(storage);
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(loaded.envelope.currentStep).toBe(3);
    expect(loaded.envelope.values.applicantFullName).toBe('Uwasescriptalert(1)/script Marie');
    expect(loaded.envelope.values.preferredLocale).toBe('rw');
    expect(loaded.envelope.idempotencyKey.length).toBeGreaterThanOrEqual(16);
  });

  it('validates Rwandan National ID, TIN, and carrier-specific MoMo prefixes per step', () => {
    const fresh = createFreshEnvelope().values;

    const step0Invalid = validateWizardStep(0, {
      ...fresh,
      applicantFullName: 'Al',
      nationalId: '2199080012345678', // starts with 2 instead of 1
      phoneE164: '0788123456', // missing +250
    });
    expect(step0Invalid.valid).toBe(false);
    if (!step0Invalid.valid) {
      expect(step0Invalid.fieldErrors.applicantFullName).toBe('ERR_FULL_NAME_SHORT');
      expect(step0Invalid.fieldErrors.nationalId).toBe('ERR_INVALID_NID');
      expect(step0Invalid.fieldErrors.phoneE164).toBe('ERR_INVALID_RW_PHONE');
    }

    // MTN MoMo selected with Airtel +25072 number must fail
    const step2Mismatch = validateWizardStep(2, {
      ...fresh,
      rraTin: '104928371',
      settlementRail: 'MTN_MOMO',
      settlementAccount: '+250728123456',
    });
    expect(step2Mismatch.valid).toBe(false);
    if (!step2Mismatch.valid) {
      expect(step2Mismatch.fieldErrors.settlementAccount).toBe('ERR_MOMO_RAIL_MISMATCH');
    }

    const cleared = clearDraft(storageStub());
    expect(cleared.currentStep).toBe(0);
  });

  it('maintains complete key parity across English, Kinyarwanda, and French dictionaries', () => {
    const enErrorKeys = Object.keys(DICTIONARIES.en.errors).sort();
    for (const locale of SUPPORTED_LOCALES) {
      expect(Object.keys(DICTIONARIES[locale].errors).sort()).toEqual(enErrorKeys);
      expect(DICTIONARIES[locale].steps).toHaveLength(4);
    }
  });
});

function storageStub(): StorageLike {
  return new MemoryStorage();
}
