import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  FullOnboardingSchema,
  hasDangerousKeys,
} from '../shared/schemas.js';
import {
  AppendOnlyOnboardingStore,
  IdempotencyConflictError,
} from './submissionStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AppOptions {
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  seedSample?: boolean;
}

export function createApp(options: AppOptions = {}): {
  app: Express;
  store: AppendOnlyOnboardingStore;
} {
  const app = express();
  const store = new AppendOnlyOnboardingStore();

  if (options.seedSample !== false) {
    store.append({
      idempotencyKey: 'fg-seed-initial-ikimina-0001',
      correlationId: 'corr_seed_202201',
      input: {
        applicantFullName: 'Mukamana Clarisse',
        nationalId: '1199270045182930',
        phoneE164: '+250788412093',
        preferredLocale: 'rw',
        enterpriseName: 'Ikimina Ubumwe Kimironko',
        enterpriseCategory: 'IKIMINA_COOPERATIVE',
        province: 'Kigali City',
        district: 'Gasabo',
        sector: 'Kimironko',
        monthlyTurnoverRwf: 1850000,
        rraTin: '103948215',
        settlementRail: 'MTN_MOMO',
        settlementAccount: '+250788412093',
        confirmAccuracy: true,
        consentAuditLedger: true,
      },
    });
  }

  const rateLimitMax = options.rateLimitMax ?? 60;
  const rateLimitWindowMs = options.rateLimitWindowMs ?? 60_000;
  const ipBuckets = new Map<string, { count: number; resetAt: number }>();

  app.disable('x-powered-by');
