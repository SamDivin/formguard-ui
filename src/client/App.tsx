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
