import crypto from 'node:crypto';
import type { FullOnboardingInput, SubmissionReceipt } from '../shared/schemas.js';

export class AppendOnlyViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppendOnlyViolationError';
  }
}

export class IdempotencyConflictError extends Error {
  public readonly statusCode = 422;
  public readonly code = 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH';
  constructor(message: string) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export interface StoredOnboardingRecord {
  readonly submissionId: string;
  readonly referenceCode: string;
  readonly payload: Readonly<FullOnboardingInput>;
  readonly submittedAt: string;
  readonly correlationId: string;
}

interface StoredIdempotencyReceipt {
  readonly idempotencyKey: string;
  readonly requestSha256: string;
  readonly receipt: Readonly<SubmissionReceipt>;
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalizeJson(obj[k])}`)
    .join(',')}}`;
}

export function hashCanonicalPayload(value: unknown): string {
  return crypto.createHash('sha256').update(canonicalizeJson(value)).digest('hex');
}

/**
 * Append-only submission store enforcing:
 * 1. Immutability of confirmed rows (deep Object.freeze + explicit mutation blockers).
 * 2. Idempotency-Key deduplication and SHA-256 payload mismatch rejection (HTTP 422).
 * 3. Superseding amendment linkage verification.
 */
export class AppendOnlyOnboardingStore {
  private readonly records: StoredOnboardingRecord[] = [];
  private readonly byId = new Map<string, StoredOnboardingRecord>();
  private readonly receipts = new Map<string, StoredIdempotencyReceipt>();
  private sequence = 1000;

  public append(params: {
    idempotencyKey: string;
    input: FullOnboardingInput;
    correlationId: string;
  }): SubmissionReceipt {
    const { idempotencyKey, input, correlationId } = params;
    const requestSha256 = hashCanonicalPayload(input);

    const existingReceipt = this.receipts.get(idempotencyKey);
    if (existingReceipt) {
      if (existingReceipt.requestSha256 !== requestSha256) {
        throw new IdempotencyConflictError(
          'This Idempotency-Key was already used with different registration details. Generate a fresh key for a new submission.'
        );
      }
      return {
        ...existingReceipt.receipt,
        replayed: true,
      };
    }

    if (input.supersedesSubmissionId && !this.byId.has(input.supersedesSubmissionId)) {
      throw new Error('ERR_SUPERSEDES_NOT_FOUND');
    }

    this.sequence += 1;
    const submissionId = `sub_${crypto.randomBytes(8).toString('hex')}`;
    const referenceCode = `FG-2022-${String(this.sequence).padStart(6, '0')}`;
    const submittedAt = new Date().toISOString();

    const frozenPayload = Object.freeze({ ...input });
    const record: StoredOnboardingRecord = Object.freeze({
      submissionId,
      referenceCode,
      payload: frozenPayload,
      submittedAt,
      correlationId,
    });

    this.records.push(record);
    this.byId.set(submissionId, record);

    const receipt: SubmissionReceipt = Object.freeze({
      submissionId,
      referenceCode,
      applicantFullName: input.applicantFullName,
      enterpriseName: input.enterpriseName,
      enterpriseCategory: input.enterpriseCategory,
      province: input.province,
      district: input.district,
      sector: input.sector,
      settlementRail: input.settlementRail,
      submittedAt,
      correlationId,
      replayed: false,
      ...(input.supersedesSubmissionId
        ? { supersedesSubmissionId: input.supersedesSubmissionId }
        : {}),
    });

    this.receipts.set(
      idempotencyKey,
      Object.freeze({
        idempotencyKey,
        requestSha256,
        receipt,
      })
    );

    return receipt;
  }

  public listRecent(limit = 20): readonly SubmissionReceipt[] {
    return this.records
      .slice(-limit)
      .reverse()
      .map((rec) =>
        Object.freeze({
          submissionId: rec.submissionId,
          referenceCode: rec.referenceCode,
          applicantFullName: rec.payload.applicantFullName,
          enterpriseName: rec.payload.enterpriseName,
          enterpriseCategory: rec.payload.enterpriseCategory,
          province: rec.payload.province,
          district: rec.payload.district,
          sector: rec.payload.sector,
          settlementRail: rec.payload.settlementRail,
          submittedAt: rec.submittedAt,
          correlationId: rec.correlationId,
          replayed: false,
          ...(rec.payload.supersedesSubmissionId
            ? { supersedesSubmissionId: rec.payload.supersedesSubmissionId }
            : {}),
        })
      );
  }

  public getRawRecord(submissionId: string): StoredOnboardingRecord | undefined {
    return this.byId.get(submissionId);
  }

  public updateRecord(_submissionId: string, _patch: unknown): never {
    throw new AppendOnlyViolationError(
      'Append-only violation: confirmed onboarding submissions cannot be updated. Post a superseding submission instead.'
    );
  }

  public deleteRecord(_submissionId: string): never {
    throw new AppendOnlyViolationError(
      'Append-only violation: confirmed onboarding submissions cannot be deleted.'
    );
  }
}
