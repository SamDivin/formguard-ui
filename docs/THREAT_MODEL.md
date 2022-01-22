# Threat Model — FormGuard UI (Month 01 · Jan 2022)

## 1. Assets Protected
1. **Applicant PII & Statutory Identifiers**: 16-digit Rwandan National ID, RRA 9-digit TIN, phone numbers, and settlement account numbers.
2. **Submission Ledger Integrity**: Immutable onboarding receipts (`FG-2022-XXXXXX`) and timestamps.
3. **Service Availability**: Protection against oversized JSON payload floods and brute-force abuse.

## 2. Attack Vectors & Mitigations

| ID | Threat / Attack Vector | Impact | Concrete Mitigation | Verification Test |
