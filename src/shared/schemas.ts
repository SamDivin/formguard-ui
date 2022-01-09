import { z } from 'zod';

export const SUPPORTED_LOCALES = ['en', 'rw', 'fr'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const ENTERPRISE_CATEGORIES = [
  'INDIVIDUAL_MERCHANT',
  'IKIMINA_COOPERATIVE',
  'AGRIBUSINESS_SME',
] as const;
export type EnterpriseCategory = (typeof ENTERPRISE_CATEGORIES)[number];

export const RWANDA_PROVINCES = [
  'Kigali City',
  'Northern Province',
  'Southern Province',
  'Eastern Province',
  'Western Province',
] as const;
export type RwandaProvince = (typeof RWANDA_PROVINCES)[number];

export const SETTLEMENT_RAILS = [
  'MTN_MOMO',
  'AIRTEL_MONEY',
  'BK_RWANDA',
  'EQUITY_RWANDA',
] as const;
export type SettlementRail = (typeof SETTLEMENT_RAILS)[number];

const SAFE_TEXT_REGEX = /^[^\u0000-\u001F\u007F<>]+$/;

/**
 * Recursively inspects parsed JSON objects (including non-enumerable or prototype keys
 * produced via JSON.parse('{"__proto__": ...}')) to block prototype pollution vectors.
 */
export function hasDangerousKeys(input: unknown, depth = 0): boolean {
  if (depth > 12) return true;
  if (input === null || typeof input !== 'object') return false;

  if (Array.isArray(input)) {
    return input.some((item) => hasDangerousKeys(item, depth + 1));
  }

  const record = input as Record<string, unknown>;
  const ownNames = Object.getOwnPropertyNames(record);
  for (const key of ownNames) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasDangerousKeys(record[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export const ApplicantStepSchema = z
  .object({
    applicantFullName: z
      .string()
      .trim()
      .min(3, 'ERR_FULL_NAME_SHORT')
      .max(120, 'ERR_FULL_NAME_LONG')
      .regex(SAFE_TEXT_REGEX, 'ERR_UNSAFE_CHARS'),
    nationalId: z
      .string()
      .trim()
      .regex(/^1(19[0-9]{2}|200[0-8])[78][0-9]{10}$/, 'ERR_INVALID_NID'),
    phoneE164: z
      .string()
      .trim()
      .regex(/^\+2507[2389][0-9]{7}$/, 'ERR_INVALID_RW_PHONE'),
    preferredLocale: z.enum(SUPPORTED_LOCALES, {
      errorMap: () => ({ message: 'ERR_INVALID_LOCALE' }),
    }),
  })
  .strict();

export const EnterpriseStepSchema = z
  .object({
    enterpriseName: z
      .string()
      .trim()
      .min(2, 'ERR_ENTERPRISE_SHORT')
      .max(120, 'ERR_ENTERPRISE_LONG')
      .regex(SAFE_TEXT_REGEX, 'ERR_UNSAFE_CHARS'),
    enterpriseCategory: z.enum(ENTERPRISE_CATEGORIES, {
      errorMap: () => ({ message: 'ERR_INVALID_CATEGORY' }),
    }),
    province: z.enum(RWANDA_PROVINCES, {
      errorMap: () => ({ message: 'ERR_INVALID_PROVINCE' }),
    }),
    district: z
      .string()
      .trim()
      .min(2, 'ERR_DISTRICT_REQUIRED')
      .max(60, 'ERR_DISTRICT_REQUIRED')
      .regex(SAFE_TEXT_REGEX, 'ERR_UNSAFE_CHARS'),
    sector: z
      .string()
      .trim()
      .min(2, 'ERR_SECTOR_REQUIRED')
      .max(60, 'ERR_SECTOR_REQUIRED')
      .regex(SAFE_TEXT_REGEX, 'ERR_UNSAFE_CHARS'),
    monthlyTurnoverRwf: z
      .number({ invalid_type_error: 'ERR_TURNOVER_INT' })
      .int('ERR_TURNOVER_INT')
      .min(0, 'ERR_TURNOVER_RANGE')
      .max(5_000_000_000, 'ERR_TURNOVER_RANGE'),
  })
  .strict();

export const SettlementBaseSchema = z
  .object({
    rraTin: z
      .string()
      .trim()
      .regex(/^1[0-9]{8}$/, 'ERR_INVALID_TIN'),
    settlementRail: z.enum(SETTLEMENT_RAILS, {
      errorMap: () => ({ message: 'ERR_INVALID_RAIL' }),
    }),
    settlementAccount: z
      .string()
      .trim()
      .min(8, 'ERR_INVALID_SETTLEMENT_ACCT')
      .max(34, 'ERR_INVALID_SETTLEMENT_ACCT')
      .regex(/^[+0-9A-Z-]+$/, 'ERR_INVALID_SETTLEMENT_ACCT'),
  })
  .strict();

export const SettlementStepSchema = SettlementBaseSchema.superRefine((val, ctx) => {
  if (val.settlementRail === 'MTN_MOMO' || val.settlementRail === 'AIRTEL_MONEY') {
    const expectedPrefix =
      val.settlementRail === 'MTN_MOMO' ? /^\+2507[89][0-9]{7}$/ : /^\+2507[23][0-9]{7}$/;
    if (!expectedPrefix.test(val.settlementAccount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['settlementAccount'],
        message: 'ERR_MOMO_RAIL_MISMATCH',
      });
    }
  } else {
    if (!/^[0-9-]{10,24}$/.test(val.settlementAccount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['settlementAccount'],
        message: 'ERR_BANK_ACCT_FORMAT',
      });
    }
  }
});

export const AttestationStepSchema = z
  .object({
    confirmAccuracy: z.literal(true, {
      errorMap: () => ({ message: 'ERR_ATTEST_ACCURACY' }),
    }),
    consentAuditLedger: z.literal(true, {
      errorMap: () => ({ message: 'ERR_ATTEST_LEDGER' }),
    }),
    supersedesSubmissionId: z
      .string()
      .trim()
      .regex(/^sub_[a-zA-Z0-9_-]{8,40}$/, 'ERR_INVALID_SUPERSEDES_ID')
      .optional(),
  })
  .strict();

export const FullOnboardingSchema = ApplicantStepSchema.merge(EnterpriseStepSchema)
  .merge(SettlementBaseSchema)
  .merge(AttestationStepSchema)
  .strict()
  .superRefine((val, ctx) => {
    if (val.settlementRail === 'MTN_MOMO' || val.settlementRail === 'AIRTEL_MONEY') {
      const expectedPrefix =
        val.settlementRail === 'MTN_MOMO' ? /^\+2507[89][0-9]{7}$/ : /^\+2507[23][0-9]{7}$/;
      if (!expectedPrefix.test(val.settlementAccount)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['settlementAccount'],
          message: 'ERR_MOMO_RAIL_MISMATCH',
        });
      }
    } else if (!/^[0-9-]{10,24}$/.test(val.settlementAccount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['settlementAccount'],
        message: 'ERR_BANK_ACCT_FORMAT',
      });
    }
  });

export type ApplicantStepInput = z.infer<typeof ApplicantStepSchema>;
export type EnterpriseStepInput = z.infer<typeof EnterpriseStepSchema>;
export type SettlementStepInput = z.infer<typeof SettlementStepSchema>;
export type AttestationStepInput = z.infer<typeof AttestationStepSchema>;
export type FullOnboardingInput = z.infer<typeof FullOnboardingSchema>;

export type OnboardingDraftValues = {
  applicantFullName: string;
  nationalId: string;
  phoneE164: string;
  preferredLocale: SupportedLocale;
  enterpriseName: string;
  enterpriseCategory: EnterpriseCategory;
  province: RwandaProvince;
  district: string;
  sector: string;
  monthlyTurnoverRwf: string;
  rraTin: string;
  settlementRail: SettlementRail;
  settlementAccount: string;
  confirmAccuracy: boolean;
  consentAuditLedger: boolean;
};

export const INITIAL_DRAFT_VALUES: OnboardingDraftValues = {
  applicantFullName: '',
  nationalId: '',
  phoneE164: '+25078',
  preferredLocale: 'en',
  enterpriseName: '',
  enterpriseCategory: 'INDIVIDUAL_MERCHANT',
  province: 'Kigali City',
  district: 'Gasabo',
  sector: 'Remera',
  monthlyTurnoverRwf: '450000',
  rraTin: '',
  settlementRail: 'MTN_MOMO',
  settlementAccount: '+25078',
  confirmAccuracy: false,
  consentAuditLedger: false,
};

export interface SubmissionReceipt {
  submissionId: string;
  referenceCode: string;
  applicantFullName: string;
  enterpriseName: string;
  enterpriseCategory: EnterpriseCategory;
  province: RwandaProvince;
  district: string;
  sector: string;
  settlementRail: SettlementRail;
  submittedAt: string;
  correlationId: string;
  replayed: boolean;
  supersedesSubmissionId?: string;
}

export const STEP_FIELD_ORDER: readonly (readonly (keyof OnboardingDraftValues)[])[] = [
  ['applicantFullName', 'nationalId', 'phoneE164', 'preferredLocale'],
  ['enterpriseName', 'enterpriseCategory', 'province', 'district', 'sector', 'monthlyTurnoverRwf'],
  ['rraTin', 'settlementRail', 'settlementAccount'],
  ['confirmAccuracy', 'consentAuditLedger'],
];

export function validateWizardStep(
  stepIndex: number,
  values: OnboardingDraftValues
): { valid: true } | { valid: false; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};

  let result: z.SafeParseReturnType<unknown, unknown>;
  if (stepIndex === 0) {
    result = ApplicantStepSchema.safeParse({
      applicantFullName: values.applicantFullName,
      nationalId: values.nationalId,
      phoneE164: values.phoneE164,
      preferredLocale: values.preferredLocale,
    });
  } else if (stepIndex === 1) {
    const parsedTurnover =
      values.monthlyTurnoverRwf.trim() === '' || !/^-?\d+$/.test(values.monthlyTurnoverRwf.trim())
        ? Number.NaN
        : Number(values.monthlyTurnoverRwf.trim());
    result = EnterpriseStepSchema.safeParse({
      enterpriseName: values.enterpriseName,
      enterpriseCategory: values.enterpriseCategory,
      province: values.province,
      district: values.district,
      sector: values.sector,
      monthlyTurnoverRwf: parsedTurnover,
    });
  } else if (stepIndex === 2) {
    result = SettlementStepSchema.safeParse({
      rraTin: values.rraTin,
      settlementRail: values.settlementRail,
      settlementAccount: values.settlementAccount,
    });
  } else {
    result = AttestationStepSchema.safeParse({
      confirmAccuracy: values.confirmAccuracy,
      consentAuditLedger: values.consentAuditLedger,
    });
  }

  if (result.success) {
    return { valid: true };
  }

  for (const issue of result.error.issues) {
    const fieldName = String(issue.path[0] ?? 'form');
    if (!fieldErrors[fieldName]) {
      fieldErrors[fieldName] = issue.message;
    }
  }
  return { valid: false, fieldErrors };
}
