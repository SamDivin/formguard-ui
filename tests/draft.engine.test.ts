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
