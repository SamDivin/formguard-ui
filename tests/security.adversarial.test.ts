import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { AppendOnlyViolationError } from '../src/server/submissionStore.js';

const VALID_SUBMISSION = {
  applicantFullName: 'Ndayisaba Eric',
  nationalId: '1199580098765432',
  phoneE164: '+250788654321',
  preferredLocale: 'en',
  enterpriseName: 'Nyamirambo Fresh Produce Ltd',
  enterpriseCategory: 'AGRIBUSINESS_SME',
  province: 'Kigali City',
  district: 'Nyarugenge',
  sector: 'Nyamirambo',
  monthlyTurnoverRwf: 2400000,
  rraTin: '109283746',
  settlementRail: 'MTN_MOMO',
  settlementAccount: '+250788654321',
  confirmAccuracy: true,
  consentAuditLedger: true,
};

describe('FormGuard Adversarial Security & Idempotency Suite', () => {
  it('enforces Idempotency-Key header and returns identical receipt on network retry without duplicating rows', async () => {
    const { app } = createApp({ seedSample: false });

    // Missing header -> 400
    const missingKeyRes = await request(app).post('/api/submissions').send(VALID_SUBMISSION);
    expect(missingKeyRes.status).toBe(400);
    expect(missingKeyRes.body.error).toBe('MISSING_OR_INVALID_IDEMPOTENCY_KEY');
    expect(missingKeyRes.headers['x-correlation-id']).toMatch(/^corr_/);

    // First post -> 201
    const idemKey = 'fg-idem-test-retry-20220121-0001';
    const first = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', idemKey)
      .send(VALID_SUBMISSION);
    expect(first.status).toBe(201);
    expect(first.body.receipt.replayed).toBe(false);

    // Retry with identical payload & key -> 200 with exact same submissionId & referenceCode
    const second = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', idemKey)
      .send(VALID_SUBMISSION);
    expect(second.status).toBe(200);
    expect(second.body.receipt.replayed).toBe(true);
    expect(second.body.receipt.submissionId).toBe(first.body.receipt.submissionId);
    expect(second.body.receipt.referenceCode).toBe(first.body.receipt.referenceCode);

    // Verify ledger has exactly 1 entry
    const listRes = await request(app).get('/api/submissions');
    expect(listRes.body.items).toHaveLength(1);
  });

  it('rejects Idempotency-Key reuse when attacker alters settlement account (HTTP 422)', async () => {
    const { app } = createApp({ seedSample: false });
    const idemKey = 'fg-idem-hijack-attempt-20220121';

    const initial = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', idemKey)
      .send(VALID_SUBMISSION);
    expect(initial.status).toBe(201);

    const tampered = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', idemKey)
      .send({
        ...VALID_SUBMISSION,
        settlementAccount: '+250789999999', // altered payout destination!
      });
    expect(tampered.status).toBe(422);
    expect(tampered.body.error).toBe('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
  });

  it('blocks prototype pollution (__proto__ / constructor) and unknown injected fields', async () => {
    const { app } = createApp({ seedSample: false });

    const protoRes = await request(app)
      .post('/api/submissions')
      .set('Content-Type', 'application/json')
      .set('Idempotency-Key', 'fg-idem-proto-pollution-0001')
      .send(
        '{"applicantFullName":"Attacker","__proto__":{"isAdmin":true},"nationalId":"1199580098765432"}'
      );
    expect(protoRes.status).toBe(400);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();

    // Unknown field injection rejected by Zod .strict()
    const extraFieldRes = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', 'fg-idem-extra-field-0002')
      .send({
        ...VALID_SUBMISSION,
        role: 'SUPER_ADMIN',
      });
    expect(extraFieldRes.status).toBe(400);
    expect(extraFieldRes.body.error).toBe('VALIDATION_FAILED');
  });

  it('rejects oversized JSON bombs (>16KB) with HTTP 413 without leaking stack traces', async () => {
    const { app } = createApp({ seedSample: false });
    const giantString = 'A'.repeat(24 * 1024);

    const res = await request(app)
      .post('/api/submissions')
      .set('Idempotency-Key', 'fg-idem-json-bomb-0003')
      .send({ ...VALID_SUBMISSION, enterpriseName: giantString });
