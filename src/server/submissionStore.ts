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
