import React, { useEffect, useRef, useState } from 'react';
import {
  clearDraft,
  loadDraft,
  saveDraft,
  type PersistedDraftEnvelope,
} from '../engine/draftStorage.js';
import { DICTIONARIES } from '../shared/i18n.js';
import {
  ENTERPRISE_CATEGORIES,
  RWANDA_PROVINCES,
  SETTLEMENT_RAILS,
  STEP_FIELD_ORDER,
  SUPPORTED_LOCALES,
  validateWizardStep,
  type EnterpriseCategory,
  type OnboardingDraftValues,
  type RwandaProvince,
  type SettlementRail,
  type SubmissionReceipt,
  type SupportedLocale,
} from '../shared/schemas.js';

export function App(): React.ReactElement {
  const initialLoadRef = useRef(
    loadDraft(typeof window !== 'undefined' ? window.localStorage : null)
  );

  const [envelope, setEnvelope] = useState<PersistedDraftEnvelope>(initialLoadRef.current.envelope);
  const [locale, setLocale] = useState<SupportedLocale>(
    initialLoadRef.current.envelope.values.preferredLocale || 'en'
  );
  const [recoveredBanner, setRecoveredBanner] = useState<boolean>(
    initialLoadRef.current.recoveredFromCorruption
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [lastSubmittedPayload, setLastSubmittedPayload] = useState<{
    idempotencyKey: string;
    body: Record<string, unknown>;
  } | null>(null);
  const [recentLedger, setRecentLedger] = useState<SubmissionReceipt[]>([]);

  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const dict = DICTIONARIES[locale];
  const { currentStep, values, idempotencyKey } = envelope;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      saveDraft(window.localStorage, envelope);
    }
  }, [envelope]);

  useEffect(() => {
    void fetchRecentSubmissions();
  }, []);

  async function fetchRecentSubmissions(): Promise<void> {
    try {
      const res = await fetch('./api/submissions');
      if (res.ok) {
        const data = (await res.json()) as { items: SubmissionReceipt[] };
        setRecentLedger(data.items);
      }
    } catch {
      // Offline / transient network tolerance
    }
  }

  function updateField<K extends keyof OnboardingDraftValues>(
    field: K,
    value: OnboardingDraftValues[K]
  ): void {
    setEnvelope((prev) => ({
      ...prev,
      values: {
        ...prev.values,
        [field]: value,
      },
    }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function handleLocaleChange(nextLocale: SupportedLocale): void {
    setLocale(nextLocale);
    updateField('preferredLocale', nextLocale);
  }

  function focusField(fieldName: string): void {
    const el = document.getElementById(`field-${fieldName}`);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
  }

  function handleNextStep(e: React.FormEvent): void {
    e.preventDefault();
    setServerError(null);

    const validation = validateWizardStep(currentStep, values);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setFieldErrors({});
    if (currentStep < 3) {
      setEnvelope((prev) => ({ ...prev, currentStep: prev.currentStep + 1 }));
      requestAnimationFrame(() => stepHeadingRef.current?.focus());
    } else {
      void submitOnboarding();
    }
  }

  function handleBackStep(): void {
    setFieldErrors({});
    setServerError(null);
    setEnvelope((prev) => ({ ...prev, currentStep: Math.max(0, prev.currentStep - 1) }));
    requestAnimationFrame(() => stepHeadingRef.current?.focus());
  }

  function jumpToStep(targetStep: number): void {
    if (targetStep < currentStep) {
      setFieldErrors({});
      setServerError(null);
      setEnvelope((prev) => ({ ...prev, currentStep: targetStep }));
      requestAnimationFrame(() => stepHeadingRef.current?.focus());
    }
  }

  function handleLoadDemo(): void {
    setFieldErrors({});
    setServerError(null);
    setRecoveredBanner(false);
    setEnvelope((prev) => ({
      ...prev,
      values: {
        applicantFullName: 'Uwimana Diane',
        nationalId: '1199470028391045',
        phoneE164: '+250788319402',
        preferredLocale: locale,
        enterpriseName: 'Koperative Terimbere Gasabo',
        enterpriseCategory: 'IKIMINA_COOPERATIVE',
        province: 'Kigali City',
        district: 'Gasabo',
        sector: 'Remera',
        monthlyTurnoverRwf: '1250000',
        rraTin: '105839204',
        settlementRail: 'MTN_MOMO',
        settlementAccount: '+250788319402',
        confirmAccuracy: true,
        consentAuditLedger: true,
      },
    }));
  }

  function handleClearDraft(): void {
    const fresh = clearDraft(typeof window !== 'undefined' ? window.localStorage : null);
    fresh.values.preferredLocale = locale;
    setEnvelope(fresh);
    setFieldErrors({});
    setServerError(null);
    setRecoveredBanner(false);
    setReceipt(null);
  }

  async function submitOnboarding(): Promise<void> {
    for (let s = 0; s <= 3; s += 1) {
      const check = validateWizardStep(s, values);
      if (!check.valid) {
        setEnvelope((prev) => ({ ...prev, currentStep: s }));
        setFieldErrors(check.fieldErrors);
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }
    }

    const body = {
      applicantFullName: values.applicantFullName.trim(),
      nationalId: values.nationalId.trim(),
      phoneE164: values.phoneE164.trim(),
      preferredLocale: values.preferredLocale,
      enterpriseName: values.enterpriseName.trim(),
      enterpriseCategory: values.enterpriseCategory,
      province: values.province,
      district: values.district.trim(),
      sector: values.sector.trim(),
      monthlyTurnoverRwf: Number(values.monthlyTurnoverRwf.trim()),
      rraTin: values.rraTin.trim(),
      settlementRail: values.settlementRail,
      settlementAccount: values.settlementAccount.trim(),
      confirmAccuracy: values.confirmAccuracy,
      consentAuditLedger: values.consentAuditLedger,
    };

    setIsSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('./api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(body),
      });

      const data = (await res.json()) as {
        receipt?: SubmissionReceipt;
        message?: string;
        fieldErrors?: Record<string, string>;
        correlationId?: string;
      };

      if (!res.ok || !data.receipt) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setServerError(
          `${data.message ?? 'Submission rejected by server.'} ${
            data.correlationId ? `[Ref: ${data.correlationId}]` : ''
          }`
        );
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }

      setReceipt(data.receipt);
      setLastSubmittedPayload({ idempotencyKey, body });
      clearDraft(typeof window !== 'undefined' ? window.localStorage : null);
      void fetchRecentSubmissions();
    } catch {
      setServerError(
        'Network connection interrupted. Your draft and Idempotency-Key are safely preserved—retry when online.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTestIdempotentRetry(): Promise<void> {
    if (!lastSubmittedPayload) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('./api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': lastSubmittedPayload.idempotencyKey,
        },
        body: JSON.stringify(lastSubmittedPayload.body),
      });
      const data = (await res.json()) as { receipt?: SubmissionReceipt };
      if (res.ok && data.receipt) {
        setReceipt(data.receipt);
        void fetchRecentSubmissions();
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const orderedErrors = (STEP_FIELD_ORDER[currentStep] ?? [])
    .filter((f) => Boolean(fieldErrors[f]))
    .map((f) => ({
      field: f,
      message: dict.errors[fieldErrors[f]!] ?? fieldErrors[f]!,
    }));

  return (
    <div className="fg-app">
      <header className="fg-topbar">
        <div className="fg-topbar-inner">
          <div className="fg-brand">
            <div className="fg-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <div className="fg-brand-row">
                <span className="fg-brand-title">FormGuard UI</span>
                <span className="fg-ver-pill">RW-CIVIC · JAN 2022</span>
              </div>
              <div className="fg-brand-sub">{dict.appSubtitle}</div>
            </div>
          </div>

          <div className="fg-top-controls">
            <div className="fg-draft-pill" role="status" aria-live="polite">
              <span>✓ {dict.draftSavedBadge}</span>
            </div>

            <div className="fg-locale-seg" role="group" aria-label="Language selector">
              {SUPPORTED_LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`fg-locale-btn ${locale === loc ? 'active' : ''}`}
                  aria-pressed={locale === loc}
                  onClick={() => handleLocaleChange(loc)}
                >
                  {loc.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="fg-workspace">
        <section className="fg-col-main" aria-label="Onboarding Application Form">
          {recoveredBanner && (
            <div className="fg-banner-warn" role="status" aria-live="polite">
              <span>⚠️ {dict.draftRecoveredWarning}</span>
              <button type="button" className="fg-btn-ghost" onClick={() => setRecoveredBanner(false)}>
                ✕
              </button>
            </div>
          )}

          {(orderedErrors.length > 0 || serverError) && (
            <div ref={errorSummaryRef} tabIndex={-1} role="alert" className="fg-error-summary">
              {serverError && <p className="fg-err-title">{serverError}</p>}
              {orderedErrors.length > 0 && (
                <>
                  <p className="fg-err-title">{dict.errorSummaryHeading(orderedErrors.length)}</p>
                  <ul>
                    {orderedErrors.map((err) => (
                      <li key={err.field}>
                        <button type="button" className="fg-err-jump" onClick={() => focusField(err.field)}>
                          {err.message}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          <nav aria-label="Onboarding steps" className="fg-stepper-card">
            <ol className="fg-stepper-grid">
              {dict.steps.map((label, idx) => {
                const isCurrent = idx === currentStep;
                const isDone = idx < currentStep;
                const cls = `fg-step-pill ${isCurrent ? 'current' : isDone ? 'done' : ''}`;
                const inner = (
                  <>
                    <span className="fg-step-num">{isDone ? '✓' : idx + 1}</span>
                    <span className="fg-step-meta">
                      <span className="fg-step-kicker">STEP {idx + 1}</span>
                      <span className="fg-step-name">{label}</span>
                    </span>
                  </>
                );
                return (
                  <li key={label}>
                    {isDone ? (
                      <button type="button" className={cls} onClick={() => jumpToStep(idx)}>
                        {inner}
                      </button>
                    ) : (
                      <div className={cls} aria-current={isCurrent ? 'step' : undefined}>
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>

          <article className="fg-card">
            <form onSubmit={handleNextStep} noValidate>
              <fieldset className="fg-fieldset">
                <div className="fg-card-head">
                  <div>
                    <h1 ref={stepHeadingRef} tabIndex={-1} className="fg-step-heading">
                      {dict.stepOf(currentStep + 1, 4)} — {dict.steps[currentStep]}
                    </h1>
                    <p className="fg-card-sub">{dict.appTitle}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button type="button" className="fg-btn-ghost" onClick={handleLoadDemo}>
                      {dict.fillDemoBtn}
                    </button>
                    <button type="button" className="fg-btn-ghost" onClick={handleClearDraft}>
                      {dict.clearDraftBtn}
                    </button>
                  </div>
                </div>

                {currentStep === 0 && (
                  <div className="fg-fields-grid">
                    <div className="fg-field fg-span-2">
                      <label htmlFor="field-applicantFullName">{dict.fields.applicantFullName} *</label>
                      <input
                        id="field-applicantFullName"
                        type="text"
                        value={values.applicantFullName}
                        aria-invalid={Boolean(fieldErrors.applicantFullName)}
                        onChange={(e) => updateField('applicantFullName', e.target.value)}
                      />
                      {fieldErrors.applicantFullName && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.applicantFullName] ?? fieldErrors.applicantFullName}
                        </span>
                      )}
                    </div>

                    <div className="fg-field fg-span-2">
                      <label htmlFor="field-nationalId">{dict.fields.nationalId} *</label>
                      <input
                        id="field-nationalId"
                        type="text"
                        inputMode="numeric"
                        maxLength={16}
                        className="fg-mono-input"
                        value={values.nationalId}
                        aria-invalid={Boolean(fieldErrors.nationalId)}
                        onChange={(e) => updateField('nationalId', e.target.value.replace(/\s+/g, ''))}
                      />
                      <span className="fg-hint">{dict.fields.nationalIdHint}</span>
                      {fieldErrors.nationalId && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.nationalId] ?? fieldErrors.nationalId}
                        </span>
                      )}
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-phoneE164">{dict.fields.phoneE164} *</label>
                      <input
                        id="field-phoneE164"
                        type="tel"
                        className="fg-mono-input"
                        value={values.phoneE164}
                        aria-invalid={Boolean(fieldErrors.phoneE164)}
                        onChange={(e) => updateField('phoneE164', e.target.value.replace(/\s+/g, ''))}
                      />
                      <span className="fg-hint">{dict.fields.phoneHint}</span>
                      {fieldErrors.phoneE164 && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.phoneE164] ?? fieldErrors.phoneE164}
                        </span>
                      )}
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-preferredLocale">{dict.fields.preferredLocale}</label>
                      <select
                        id="field-preferredLocale"
                        value={values.preferredLocale}
                        onChange={(e) => handleLocaleChange(e.target.value as SupportedLocale)}
                      >
                        <option value="en">English (EN)</option>
                        <option value="rw">Ikinyarwanda (RW)</option>
                        <option value="fr">Français (FR)</option>
                      </select>
                    </div>
                  </div>
                )}

                {currentStep === 1 && (
                  <div className="fg-fields-grid">
                    <div className="fg-field fg-span-2">
                      <label htmlFor="field-enterpriseName">{dict.fields.enterpriseName} *</label>
                      <input
                        id="field-enterpriseName"
                        type="text"
                        value={values.enterpriseName}
                        aria-invalid={Boolean(fieldErrors.enterpriseName)}
                        onChange={(e) => updateField('enterpriseName', e.target.value)}
                      />
                      {fieldErrors.enterpriseName && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.enterpriseName] ?? fieldErrors.enterpriseName}
                        </span>
                      )}
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-enterpriseCategory">{dict.fields.enterpriseCategory} *</label>
                      <select
                        id="field-enterpriseCategory"
                        value={values.enterpriseCategory}
                        onChange={(e) =>
                          updateField('enterpriseCategory', e.target.value as EnterpriseCategory)
                        }
                      >
                        {ENTERPRISE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {dict.categories[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-province">{dict.fields.province} *</label>
                      <select
                        id="field-province"
                        value={values.province}
                        onChange={(e) => updateField('province', e.target.value as RwandaProvince)}
                      >
                        {RWANDA_PROVINCES.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-district">{dict.fields.district} *</label>
                      <input
                        id="field-district"
                        type="text"
                        value={values.district}
                        aria-invalid={Boolean(fieldErrors.district)}
                        onChange={(e) => updateField('district', e.target.value)}
                      />
                      {fieldErrors.district && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.district] ?? fieldErrors.district}
                        </span>
                      )}
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-sector">{dict.fields.sector} *</label>
                      <input
                        id="field-sector"
                        type="text"
                        value={values.sector}
                        aria-invalid={Boolean(fieldErrors.sector)}
                        onChange={(e) => updateField('sector', e.target.value)}
                      />
                      {fieldErrors.sector && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.sector] ?? fieldErrors.sector}
                        </span>
                      )}
                    </div>

                    <div className="fg-field fg-span-2">
                      <label htmlFor="field-monthlyTurnoverRwf">{dict.fields.monthlyTurnoverRwf} *</label>
                      <input
                        id="field-monthlyTurnoverRwf"
                        type="text"
                        inputMode="numeric"
                        className="fg-mono-input"
                        value={values.monthlyTurnoverRwf}
                        aria-invalid={Boolean(fieldErrors.monthlyTurnoverRwf)}
                        onChange={(e) =>
                          updateField('monthlyTurnoverRwf', e.target.value.replace(/[^\d-]/g, ''))
                        }
                      />
                      <span className="fg-hint">{dict.fields.turnoverHint}</span>
                      {fieldErrors.monthlyTurnoverRwf && (
                        <span className="fg-inline-err">
                          {dict.errors[fieldErrors.monthlyTurnoverRwf] ?? fieldErrors.monthlyTurnoverRwf}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="fg-fields-grid">
                    <div className="fg-field fg-span-2">
                      <label>{dict.fields.settlementRail} *</label>
                      <div className="fg-rail-grid" role="radiogroup" aria-label={dict.fields.settlementRail}>
                        {SETTLEMENT_RAILS.map((rail) => (
                          <label
                            key={rail}
                            className={`fg-rail-card ${values.settlementRail === rail ? 'selected' : ''}`}
                          >
                            <input
                              type="radio"
                              name="settlementRail"
                              value={rail}
                              checked={values.settlementRail === rail}
                              onChange={() => updateField('settlementRail', rail)}
                            />
                            <strong>{dict.rails[rail]}</strong>
                            <span>{rail}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="fg-field">
                      <label htmlFor="field-rraTin">{dict.fields.rraTin} *</label>
                      <input
                        id="field-rraTin"
                        type="text"
                        inputMode="numeric"
                        maxLength={9}
