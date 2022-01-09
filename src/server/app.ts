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

  // Correlation ID & strict security headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    const correlationId = `corr_${crypto.randomBytes(6).toString('hex')}`;
    (req as Request & { correlationId: string }).correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'self';"
    );
    next();
  });

  // Sliding-window rate limiter on mutating API routes
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const correlationId = (req as Request & { correlationId: string }).correlationId;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = ipBuckets.get(ip);

    if (!bucket || now >= bucket.resetAt) {
      ipBuckets.set(ip, { count: 1, resetAt: now + rateLimitWindowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > rateLimitMax) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please wait a moment and try again.',
        retryAfterSeconds: retryAfterSec,
        correlationId,
      });
      return;
    }
    next();
  });

  // Strict 16KB body limit + raw JSON prototype-pollution inspection
  app.use(
    express.json({
      limit: '16kb',
      verify: (_req, _res, buf) => {
        const raw = buf.toString('utf8');
        if (
          raw.includes('"__proto__"') ||
          raw.includes('"constructor"') ||
          raw.includes('"prototype"')
        ) {
          const err = new Error('DANGEROUS_JSON_KEY') as Error & { status?: number };
          err.status = 400;
          throw err;
        }
      },
    })
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'formguard-ui', month: '2022-01' });
  });

  app.get('/api/submissions', (_req: Request, res: Response) => {
    res.json({ items: store.listRecent(25) });
  });

  app.post('/api/submissions', (req: Request, res: Response) => {
    const correlationId = (req as Request & { correlationId: string }).correlationId;
    const idempotencyKey = req.header('Idempotency-Key')?.trim() ?? '';

    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
      res.status(400).json({
        error: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        message:
          'Every registration submission requires a valid Idempotency-Key header (16–128 characters).',
        correlationId,
      });
      return;
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || hasDangerousKeys(req.body)) {
      res.status(400).json({
        error: 'INVALID_PAYLOAD',
        message: 'Request body must be a clean JSON object.',
        correlationId,
      });
      return;
    }

    const parsed = FullOnboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'payload';
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      res.status(400).json({
        error: 'VALIDATION_FAILED',
        message: 'One or more onboarding fields failed server verification.',
        fieldErrors,
        correlationId,
      });
      return;
    }

    try {
      const receipt = store.append({
        idempotencyKey,
        input: parsed.data,
        correlationId,
