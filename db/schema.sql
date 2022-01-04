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
    enterprise_category      TEXT NOT NULL CHECK (enterprise_category IN ('INDIVIDUAL_MERCHANT', 'IKIMINA_COOPERATIVE', 'AGRIBUSINESS_SME')),
    province                 TEXT NOT NULL,
    district                 TEXT NOT NULL,
    sector                   TEXT NOT NULL,
    monthly_turnover_rwf     BIGINT NOT NULL CHECK (monthly_turnover_rwf >= 0 AND monthly_turnover_rwf <= 5000000000),
    rra_tin                  CHAR(9) NOT NULL CHECK (rra_tin ~ '^1[0-9]{8}$'),
    settlement_rail          TEXT NOT NULL CHECK (settlement_rail IN ('MTN_MOMO', 'AIRTEL_MONEY', 'BK_RWANDA', 'EQUITY_RWANDA')),
    settlement_account       TEXT NOT NULL CHECK (char_length(settlement_account) BETWEEN 8 AND 34),
    supersedes_submission_id TEXT REFERENCES onboarding_submissions(submission_id),
    correlation_id           TEXT NOT NULL,
    submitted_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_onboarding_national_id ON onboarding_submissions(national_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_rra_tin ON onboarding_submissions(rra_tin);

-- Append-Only Enforcement: Confirmed onboarding records are never updated or deleted.
CREATE OR REPLACE FUNCTION prevent_onboarding_submission_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Append-only violation: onboarding_submissions rows cannot be updated or deleted (submission_id=%). Post a superseding submission instead.', OLD.submission_id;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_onboarding_append_only ON onboarding_submissions;
CREATE TRIGGER trg_onboarding_append_only
BEFORE UPDATE OR DELETE ON onboarding_submissions
FOR EACH ROW EXECUTE FUNCTION prevent_onboarding_submission_mutation();

CREATE TABLE IF NOT EXISTS idempotency_receipts (
    idempotency_key TEXT PRIMARY KEY CHECK (char_length(idempotency_key) BETWEEN 16 AND 128),
    request_sha256  CHAR(64) NOT NULL,
    status_code     INTEGER NOT NULL,
    response_json   JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
