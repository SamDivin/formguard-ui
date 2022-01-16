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
