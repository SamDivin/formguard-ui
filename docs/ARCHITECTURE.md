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
