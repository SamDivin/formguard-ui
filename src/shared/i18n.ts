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
      preferredLocale: 'Official Communication Language',
      enterpriseName: 'Enterprise or Ikimina Name',
      enterpriseCategory: 'Registration Category',
      province: 'Province',
      district: 'District',
      sector: 'Sector (Umurenge)',
      monthlyTurnoverRwf: 'Estimated Monthly Turnover (RWF)',
      turnoverHint: 'Whole Rwandan Francs only — no decimals',
      rraTin: 'RRA Tax Identification Number (TIN)',
      tinHint: '9 digits starting with 1 (e.g. 104829301)',
      settlementRail: 'Settlement Payout Rail',
      settlementAccount: 'Settlement Account / Mobile Wallet',
      settlementHintMomo: 'Must match carrier prefix (+25078/79 for MTN, +25072/73 for Airtel)',
      settlementHintBank: '10 to 24 digit bank account number (digits and hyphens)',
      confirmAccuracy:
        'I attest that the National ID, TIN, and enterprise details provided are accurate.',
      consentAuditLedger:
        'I understand confirmed registrations are recorded in an append-only audit ledger.',
    },
    categories: {
      INDIVIDUAL_MERCHANT: 'Individual Micro-Merchant',
      IKIMINA_COOPERATIVE: 'Ikimina / Savings Cooperative',
      AGRIBUSINESS_SME: 'Agribusiness & Smallholder Collective',
    },
    rails: {
      MTN_MOMO: 'MTN MoMo Rwanda (+250 78/79)',
      AIRTEL_MONEY: 'Airtel Money Rwanda (+250 72/73)',
      BK_RWANDA: 'Bank of Kigali (BK)',
      EQUITY_RWANDA: 'Equity Bank Rwanda',
    },
    buttons: {
      back: 'Previous Step',
      next: 'Validate & Continue',
      submit: 'Submit Registration',
      submitting: 'Recording Receipt…',
      editStep: 'Edit',
      startNew: 'Start Fresh Application',
      retrySameKey: 'Test Network Retry (Same Idempotency-Key)',
    },
    reviewHeading: 'Verify All Details Before Final Ledger Commit',
    receiptHeading: 'Registration Confirmed & Locked',
    receiptSub: 'Your onboarding record has been committed to the append-only registry.',
    receiptReplayedNote:
      'Idempotent Replay Verified: Duplicate request returned your original receipt without creating a second entry.',
    recentLedgerHeading: 'Append-Only Registry Feed',
    errors: {
      ERR_FULL_NAME_SHORT: 'Enter your full legal name (at least 3 characters).',
      ERR_FULL_NAME_LONG: 'Full name must be 120 characters or fewer.',
      ERR_UNSAFE_CHARS: 'Remove angle brackets or control characters.',
      ERR_INVALID_NID:
        'Enter a valid 16-digit Rwandan National ID starting with 1 + birth year (1900–2008) + 7 or 8.',
      ERR_INVALID_RW_PHONE: 'Enter a valid Rwandan mobile number (+25078/79/72/73 followed by 7 digits).',
      ERR_INVALID_LOCALE: 'Select English, Kinyarwanda, or French.',
      ERR_ENTERPRISE_SHORT: 'Enter an enterprise or cooperative name (at least 2 characters).',
      ERR_ENTERPRISE_LONG: 'Enterprise name must be 120 characters or fewer.',
      ERR_INVALID_CATEGORY: 'Select a valid registration category.',
      ERR_INVALID_PROVINCE: 'Select one of Rwanda’s five provinces.',
      ERR_DISTRICT_REQUIRED: 'Enter a valid district name (2–60 characters).',
      ERR_SECTOR_REQUIRED: 'Enter a valid sector / Umurenge name (2–60 characters).',
      ERR_TURNOVER_INT: 'Enter monthly turnover in whole Rwandan Francs (integers only).',
      ERR_TURNOVER_RANGE: 'Turnover must be between 0 and 5,000,000,000 RWF.',
      ERR_INVALID_TIN: 'Enter a valid 9-digit RRA TIN starting with 1.',
      ERR_INVALID_RAIL: 'Choose an approved settlement rail.',
      ERR_INVALID_SETTLEMENT_ACCT: 'Enter a valid settlement account or mobile wallet number.',
      ERR_MOMO_RAIL_MISMATCH:
        'Mobile wallet prefix does not match selected carrier (MTN uses +25078/79; Airtel uses +25072/73).',
      ERR_BANK_ACCT_FORMAT: 'Bank account must contain 10 to 24 digits/hyphens.',
      ERR_ATTEST_ACCURACY: 'You must confirm accuracy of statutory details before submitting.',
      ERR_ATTEST_LEDGER: 'You must acknowledge append-only audit ledger storage.',
    },
  },
  rw: {
    appTitle: 'FormGuard · Kwiyandikisha kw’Abacuruzi n’Amakoperative',
    appSubtitle:
      'Ifishi yizewe mu ntambwe 4 ibika ibyo wanditse byikora, igenzura Indangamuntu na TIN, kandi ikirinda kwandika kabiri.',
    draftSavedBadge: 'Inyandiko yabitswe neza',
    draftRecoveredWarning:
      'Inyandiko yari yangiritse yasukuwe neza; amakuru mazima yagaruwe nta gitakaye.',
    clearDraftBtn: 'Siba Inyandiko',
    fillDemoBtn: 'Shyiramo Urugero',
    steps: ['1. Umwirondoro', '2. Ubucuruzi', '3. Imisoro & Kwishyurwa', '4. Gusuzuma'],
    stepOf: (c, t) => `Intambwe ya ${c} kuri ${t}`,
    errorSummaryHeading: (n) => `Kosora ahantu ${n} mbere yo gukomeza:`,
    fields: {
      applicantFullName: 'Amazina Yombi Yemewe n’Amategeko',
      nationalId: 'Indangamuntu y’u Rwanda (Imibare 16)',
      nationalIdHint: 'Urugero: 1 + umwaka w’amavuko (1900–2008) + 7/8 + imibare 10',
      phoneE164: 'Nimero ya Telefoni Igendanwa',
      phoneHint: 'Uburyo: +25078XXXXXXX cyangwa +25072XXXXXXX',
      preferredLocale: 'Ururimi rw’Itumanaho',
      enterpriseName: 'Izina ry’Ubucuruzi cyangwa Ikimina',
      enterpriseCategory: 'Icyiciro cyo Kwiyandikisha',
      province: 'Intara / Umujyi',
      district: 'Akarere',
      sector: 'Umurenge',
      monthlyTurnoverRwf: 'Igiteranyo cy’Ibyinjira ku Kwezi (RWF)',
      turnoverHint: 'Andika Amafaranga y’u Rwanda yuzuye nta bice',
      rraTin: 'Nimero Iranga Umusoreshwa (TIN ya RRA)',
      tinHint: 'Imibare 9 itangizwa na 1 (urugero: 104829301)',
      settlementRail: 'Uburyo bwo Kwakira Amafaranga',
      settlementAccount: 'Konti ya Banki cyangwa Nimero ya MoMo',
      settlementHintMomo: 'Igomba guhura na sosiyete (+25078/79 kuri MTN, +25072/73 kuri Airtel)',
      settlementHintBank: 'Imibare 10 kugeza kuri 24 ya konti ya banki',
      confirmAccuracy: 'Ndahamya ko Indangamuntu, TIN, n’amakuru y’ubucuruzi ari ukuri.',
      consentAuditLedger:
        'Nsobanukiwe ko ubusabe bwemejwe bubikwa mu gitabo kidahindurwa (append-only).',
    },
    categories: {
      INDIVIDUAL_MERCHANT: 'Umucuruzi ku Giti Cye',
      IKIMINA_COOPERATIVE: 'Ikimina / Koperative yo Kuzigama',
      AGRIBUSINESS_SME: 'Ubuhinzi n’Ubworozi Buciriritse',
    },
    rails: {
      MTN_MOMO: 'MTN MoMo Rwanda (+250 78/79)',
      AIRTEL_MONEY: 'Airtel Money Rwanda (+250 72/73)',
      BK_RWANDA: 'Banki ya Kigali (BK)',
      EQUITY_RWANDA: 'Equity Bank Rwanda',
    },
    buttons: {
      back: 'Subira Inyuma',
      next: 'Suzuma Ukomeze',
      submit: 'Ohereza Ubusabe',
      submitting: 'Birimo Kubikwa…',
      editStep: 'Hindura',
      startNew: 'Tangira Ubusabe Bushya',
      retrySameKey: 'Gerageza Kongera Kohereza (Idempotency-Key Imwe)',
    },
    reviewHeading: 'Suzuma Amakuru Yose Mbere yo Kwemeza Burundu',
    receiptHeading: 'Kwiyandikisha Byemejwe Kandi Byarinzwe',
    receiptSub: 'Inyandiko yawe yinjiye mu gitabo cy’ubugenzuzi kidashobora gusibwa.',
    receiptReplayedNote:
      ' Ubudahangarwa bwa Idempotency: Kohereza bwa kabiri byagaruye inyemezabwishyu ya mbere nta gusubiramo.',
    recentLedgerHeading: 'Urutonde rw’Inyandiko Zemejwe',
    errors: {
      ERR_FULL_NAME_SHORT: 'Andika amazina yawe yombi (nibura inyuguti 3).',
      ERR_FULL_NAME_LONG: 'Amazina ntarenza inyuguti 120.',
      ERR_UNSAFE_CHARS: 'Kuramo ibimenyetso bitemewe (< cyangwa >).',
      ERR_INVALID_NID:
        'Andika Indangamuntu y’imibare 16 itangizwa na 1 + umwaka w’amavuko + 7 cyangwa 8.',
      ERR_INVALID_RW_PHONE: 'Andika nimero nyayo yo mu Rwanda (+25078/79/72/73 n’imibare 7).',
      ERR_INVALID_LOCALE: 'Hitamo Icyongereza, Ikinyarwanda, cyangwa Igifaransa.',
      ERR_ENTERPRISE_SHORT: 'Andika izina ry’ubucuruzi cyangwa ikimina (nibura inyuguti 2).',
      ERR_ENTERPRISE_LONG: 'Izina ry’ubucuruzi ntirirenza inyuguti 120.',
      ERR_INVALID_CATEGORY: 'Hitamo icyiciro cyemewe.',
      ERR_INVALID_PROVINCE: 'Hitamo Intara cyangwa Umujyi wa Kigali.',
      ERR_DISTRICT_REQUIRED: 'Andika Akarere nyako.',
      ERR_SECTOR_REQUIRED: 'Andika Umurenge nyawu.',
      ERR_TURNOVER_INT: 'Andika amafaranga yuzuye gusa (imibare nta bice).',
      ERR_TURNOVER_RANGE: ' Amafaranga agomba kuba hagati ya 0 na 5,000,000,000 RWF.',
      ERR_INVALID_TIN: 'Andika TIN ya RRA y’imibare 9 itangizwa na 1.',
      ERR_INVALID_RAIL: 'Hitamo uburyo bwo kwishyurwa bwemewe.',
      ERR_INVALID_SETTLEMENT_ACCT: 'Andika konti cyangwa nimero ya MoMo yemewe.',
      ERR_MOMO_RAIL_MISMATCH:
        'Nimero ntihuye na sosiyete wahisemo (MTN ni +25078/79; Airtel ni +25072/73).',
      ERR_BANK_ACCT_FORMAT: 'Konti ya banki igomba kugira imibare 10–24.',
      ERR_ATTEST_ACCURACY: 'Emeza ko amakuru yose watanze ari ukuri.',
      ERR_ATTEST_LEDGER: 'Emeza ko usobanukiwe ububiko budahindurwa.',
    },
  },
  fr: {
    appTitle: 'FormGuard · Enregistrement des Commerçants et Coopératives',
    appSubtitle:
      'Parcours en 4 étapes avec sauvegarde locale automatique, validation CNI/NIF stricte et reçus idempotents.',
    draftSavedBadge: 'Brouillon enregistré localement',
    draftRecoveredWarning:
      'Un brouillon local endommagé a été isolé ; vos champs valides ont été restaurés sans perte.',
