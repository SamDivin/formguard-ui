import type { SupportedLocale } from './schemas.js';

export interface Dictionary {
  appTitle: string;
  appSubtitle: string;
  draftSavedBadge: string;
  draftRecoveredWarning: string;
  clearDraftBtn: string;
  fillDemoBtn: string;
  steps: [string, string, string, string];
  stepOf: (current: number, total: number) => string;
  errorSummaryHeading: (count: number) => string;
  fields: {
    applicantFullName: string;
    nationalId: string;
    nationalIdHint: string;
    phoneE164: string;
    phoneHint: string;
    preferredLocale: string;
    enterpriseName: string;
    enterpriseCategory: string;
    province: string;
    district: string;
    sector: string;
    monthlyTurnoverRwf: string;
    turnoverHint: string;
    rraTin: string;
    tinHint: string;
    settlementRail: string;
    settlementAccount: string;
    settlementHintMomo: string;
    settlementHintBank: string;
    confirmAccuracy: string;
    consentAuditLedger: string;
  };
  categories: {
    INDIVIDUAL_MERCHANT: string;
    IKIMINA_COOPERATIVE: string;
    AGRIBUSINESS_SME: string;
  };
  rails: {
    MTN_MOMO: string;
    AIRTEL_MONEY: string;
    BK_RWANDA: string;
    EQUITY_RWANDA: string;
  };
  buttons: {
    back: string;
    next: string;
    submit: string;
    submitting: string;
    editStep: string;
    startNew: string;
    retrySameKey: string;
  };
  reviewHeading: string;
  receiptHeading: string;
  receiptSub: string;
  receiptReplayedNote: string;
  recentLedgerHeading: string;
  errors: Record<string, string>;
}

export const DICTIONARIES: Record<SupportedLocale, Dictionary> = {
  en: {
    appTitle: 'FormGuard · Merchant & Cooperative Onboarding',
    appSubtitle:
      'Resilient 4-step registration with automatic local draft recovery, strict NID/TIN verification, and idempotent ledger receipts.',
    draftSavedBadge: 'Draft auto-saved locally',
    draftRecoveredWarning:
      'A damaged local draft was safely quarantined; valid fields were recovered without losing your place.',
    clearDraftBtn: 'Clear Draft',
    fillDemoBtn: 'Load Kigali Sample',
    steps: ['1. Identity', '2. Enterprise', '3. Tax & Payout', '4. Review & Sign'],
    stepOf: (c, t) => `Step ${c} of ${t}`,
    errorSummaryHeading: (n) =>
      `Please fix ${n} ${n === 1 ? 'field' : 'fields'} before continuing:`,
    fields: {
      applicantFullName: 'Applicant Full Legal Name',
      nationalId: 'Rwandan National ID (16 digits)',
      nationalIdHint: 'Format: 1 + birth year (1900–2008) + 7/8 + 10 digits (e.g. 1199480012345678)',
      phoneE164: 'Primary Mobile Number',
      phoneHint: 'Rwanda E.164 format: +25078XXXXXXX or +25072XXXXXXX',
