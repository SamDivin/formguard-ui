# Threat Model — FormGuard UI (Month 01 · Jan 2022)

## 1. Assets Protected
1. **Applicant PII & Statutory Identifiers**: 16-digit Rwandan National ID, RRA 9-digit TIN, phone numbers, and settlement account numbers.
2. **Submission Ledger Integrity**: Immutable onboarding receipts (`FG-2022-XXXXXX`) and timestamps.
3. **Service Availability**: Protection against oversized JSON payload floods and brute-force abuse.

## 2. Attack Vectors & Mitigations

| ID | Threat / Attack Vector | Impact | Concrete Mitigation | Verification Test |
|---|---|---|---|---|
| TM-01 | **Client-Side Validation Bypass**: Attacker posts directly to `/api/submissions` skipping Steps 1–3 UI checks. | Corrupt or incomplete onboarding record persisted. | Server runs `FullOnboardingSchema.safeParse()` with `.strict()` on every request. | `tests/security.adversarial.test.ts` — invalid NID/TIN rejected with `400`. |
| TM-02 | **Prototype Pollution (`__proto__` / `constructor`)**: Crafted JSON attempts to pollute `Object.prototype`. | Privilege bypass or server crash. | Recursive dangerous-key detector + Zod `.strict()` rejects polluted payloads immediately. | `tests/security.adversarial.test.ts` — `__proto__` injection test. |
| TM-03 | **Oversized Payload DoS**: Multi-megabyte JSON bomb sent to onboarding endpoint. | Event-loop blocking and memory exhaustion. | `express.json({ limit: '16kb' })` returns `413 Payload Too Large` before schema execution. | `tests/security.adversarial.test.ts` — 32KB payload rejected with `413`. |
| TM-04 | **Network Retry / Replay & Key Misuse**: Flaky mobile network double-posts submission, or attacker reuses `Idempotency-Key` with altered payout account. | Duplicate merchant registration or payout redirection. | Server stores `(idempotencyKey, payloadSha256, receipt)`. Exact replay returns cached receipt; altered payload returns `422`. | `tests/security.adversarial.test.ts` — replay & mismatch tests. |
