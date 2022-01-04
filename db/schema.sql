-- FormGuard UI (Month 01 · Jan 2022)
-- Production PostgreSQL DDL with Append-Only Trigger & Idempotency Receipts

CREATE TABLE IF NOT EXISTS onboarding_submissions (
    submission_id            TEXT PRIMARY KEY,
    reference_code           TEXT NOT NULL UNIQUE,
    applicant_full_name      TEXT NOT NULL CHECK (char_length(applicant_full_name) BETWEEN 3 AND 120),
    national_id              CHAR(16) NOT NULL CHECK (national_id ~ '^1(19[0-9]{2}|200[0-8])[78][0-9]{10}$'),
    phone_e164               TEXT NOT NULL CHECK (phone_e164 ~ '^\+2507[2389][0-9]{7}$'),
    preferred_locale         TEXT NOT NULL CHECK (preferred_locale IN ('en', 'rw', 'fr')),
    enterprise_name          TEXT NOT NULL CHECK (char_length(enterprise_name) BETWEEN 2 AND 120),
