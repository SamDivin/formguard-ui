# FormGuard UI — Resilient Citizen & SME Onboarding Engine

> **Engineering Progression Manual (2022–2025)** · Month 01 (January 2022)  
> **Domain**: Public & Financial Onboarding (Kigali, Rwanda · UTC+2)  
> **Core Invariants**: Server-Side Schema Truth · Quarantine-Safe Local Draft Recovery · Mandatory Idempotency-Key · Append-Only Registry · EN/RW/FR 360px Accessibility

## 1. Societal Problem Solved
Citizens, micro-merchants, and cooperative (*ikimina*) founders frequently abandon digital registration forms when cryptic validation errors wipe out their progress, mobile refreshes erase typed data, or intermittent cellular retries create duplicate registrations.

**FormGuard UI** solves this through a 4-step accessible wizard backed by shared strict Zod contracts (16-digit Rwandan National ID, RRA 9-digit TIN, carrier-matched Mobile Money payout validation), corruption-proof local draft persistence, ARIA live error focus recovery, and an idempotent append-only API.
