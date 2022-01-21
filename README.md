# FormGuard UI — Resilient Citizen & SME Onboarding Engine

> **Engineering Progression Manual (2022–2025)** · Month 01 (January 2022)  
> **Domain**: Public & Financial Onboarding (Kigali, Rwanda · UTC+2)  
> **Core Invariants**: Server-Side Schema Truth · Quarantine-Safe Local Draft Recovery · Mandatory Idempotency-Key · Append-Only Registry · EN/RW/FR 360px Accessibility

## 1. Societal Problem Solved
Citizens, micro-merchants, and cooperative (*ikimina*) founders frequently abandon digital registration forms when cryptic validation errors wipe out their progress, mobile refreshes erase typed data, or intermittent cellular retries create duplicate registrations.

**FormGuard UI** solves this through a 4-step accessible wizard backed by shared strict Zod contracts (16-digit Rwandan National ID, RRA 9-digit TIN, carrier-matched Mobile Money payout validation), corruption-proof local draft persistence, ARIA live error focus recovery, and an idempotent append-only API.

## 2. Architecture & State Flow

| Step | Scope | Enforced Invariants |
|---|---|---|
| **1. Identity** | Legal Name, 16-digit NID, E.164 Phone, Locale | NID regex `^1(19\d{2}\|200[0-8])[78]\d{10}$`, `+2507[2389]` mobile check |
| **2. Enterprise** | Name, Category, Province/District/Sector, Turnover | Whole integer RWF (`0..5,000,000,000`), strict enum check |
| **3. Tax & Payout** | RRA 9-digit TIN, Rail (`MTN_MOMO`, `AIRTEL_MONEY`, `BK`, `EQUITY`) | Cross-field carrier prefix validation (`+25078/79` vs `+25072/73`) |
| **4. Commit** | Summary Review, Legal Attestations, `Idempotency-Key` | SHA-256 canonical payload receipt; `422` on key reuse with altered payload |

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md), and [`db/schema.sql`](db/schema.sql).

## 3. Quick Start & Verification Commands

```bash
npm install
npm run build
npm run typecheck
npm test          # Runs both draft recovery & adversarial API security suites
npm start         # Starts server on http://0.0.0.0:4001
```

### Run Security Attack Suite Explicitly
```bash
npx vitest run tests/security.adversarial.test.ts
```

## 4. Trade-Offs & Known Limitations
- **Pre-Authentication Onboarding**: Month 01 covers public citizen/merchant registration prior to session issuance. Full HTTP-only cookie sessions, refresh rotation, and RBAC arrive in Month 13 (`RoleGate API`).
- **Shared Kiosk Storage**: Because drafts persist in browser `localStorage` across refreshes, shared cybercafé/kiosk users should click **Clear Draft** if abandoning an incomplete session.
