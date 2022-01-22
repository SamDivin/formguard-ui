# Architecture & Design Decisions — FormGuard UI (Month 01 · Jan 2022)

## 1. Problem Statement
Citizens, micro-merchants, and cooperative (*ikimina*) founders in Rwanda frequently abandon digital onboarding forms when:
1. Validation rules are opaque or trigger only on final submit, wiping out 10 minutes of mobile typing.
2. Flaky 3G connectivity or accidental browser refreshes erase unsaved multi-step state.
3. Screen-reader and keyboard-only users encounter mouse-only steppers or silent inline errors.
4. Mobile retries submit the same registration twice, creating duplicate tax/merchant applications.

## 2. System Topology

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Browser Client (360px+ Responsive · EN / RW / FR · Keyboard-First)      │
│  ┌──────────────────────┐   ┌────────────────────────────────────────┐  │
│  │ Accessible Stepper   │   │ ARIA Assertive Error Summary + Focus   │  │
│  │ & Fieldset Wizard    │   │ Recovery Engine                        │  │
│  └──────────┬───────────┘   └───────────────────┬────────────────────┘  │
│             ▼                                   ▼                       │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │ Shared Zod Strict Schemas (NID 16-digit, RRA TIN, RWF Integer)   │   │
│  └──────────┬───────────────────────────────────┬───────────────────┘   │
│             ▼                                   ▼                       │
│  ┌──────────────────────┐            ┌──────────────────────────────┐   │
│  │ Versioned DraftStore │            │ Idempotent Fetch Client      │   │
│  │ (Quarantine/Recover) │            │ (Persisted Idempotency-Key)  │   │
│  └──────────────────────┘            └──────────────┬───────────────┘   │
└─────────────────────────────────────────────────────┼───────────────────┘
                                                      │ POST /api/submissions
                                                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Authoritative Onboarding API (Express + Shared Zod + Security Guards)   │
│  1. Payload Cap (16KB) & Prototype Pollution Sanitizer                  │
│  2. Rate Limiter (Per-IP sliding window)                                │
│  3. Idempotency-Key Lock & SHA-256 Canonical Hash Receipt Verification  │
│  4. Full 4-Step Server Re-Validation (Zero Trust in Client Steps)       │
│  5. Append-Only Submission Ledger (Corrections via Superseding Entry)   │
└─────────────────────────────────────────────────────────────────────────┘
```

## 3. Architecture Decision Records (ADRs)

### ADR-001: Shared Strict Zod Schemas Across Client Steps and Server Commit
- **Context**: Client-side step validation gives fast inline feedback, but attackers or stale tabs can bypass UI checks.
- **Decision**: Define step schemas (` ApplicantStepSchema`, `EnterpriseStepSchema`, `SettlementStepSchema`, `AttestationStepSchema`) in `src/shared/schemas.ts` using `.strict()` and reuse the exact composed `FullOnboardingSchema` on the server.
- **Consequence**: Unknown fields and tampered values are deterministically rejected both inline and on `POST /api/submissions`.

### ADR-002: Quarantine-Safe Local Draft Persistence
- **Context**: Naive `JSON.parse(localStorage.getItem(...))` crashes the UI if storage is truncated or manually edited.
- **Decision**: Wrap draft hydration in a versioned envelope validator (`schemaVersion: 1`) that salvages valid partial fields, clamps `currentStep` to `[0..3]`, strips `__proto__`/`constructor`, and emits a `recoveredFromCorruption` status banner rather than throwing.

### ADR-003: Mandatory Idempotency-Key with Canonical Payload Hash
- **Context**: Mobile users on intermittent connections tap "Submit" multiple times.
- **Decision**: Each draft generates and persists a UUID v4 `idempotencyKey`. The server hashes the canonicalized JSON body with SHA-256:
  - Repeat request with identical key + identical hash returns the original `201` receipt (`replayed: true`).
  - Repeat request with identical key + different hash returns `422 Unprocessable Entity` (`IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`).

### ADR-004: Append-Only Submission History
- **Context**: Onboarding records form legal audit evidence for cooperative/merchant registration.
- **Decision**: Confirmed records are immutable in memory and in `db/schema.sql` via a `BEFORE UPDATE OR DELETE` PostgreSQL trigger. Amendments must post a new submission referencing `supersedes_submission_id`.
