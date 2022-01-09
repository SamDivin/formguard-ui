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
      });
      res.status(receipt.replayed ? 200 : 201).json({ receipt });
    } catch (err) {
      if (err instanceof IdempotencyConflictError) {
        res.status(err.statusCode).json({
          error: err.code,
          message: err.message,
          correlationId,
        });
        return;
      }
      if (err instanceof Error && err.message === 'ERR_SUPERSEDES_NOT_FOUND') {
        res.status(404).json({
          error: 'SUPERSEDED_RECORD_NOT_FOUND',
          message: 'Referenced prior submission ID does not exist.',
          correlationId,
        });
        return;
      }
      res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: 'Unable to record submission at this time. Safe to retry with the same Idempotency-Key.',
        correlationId,
      });
    }
  });

  const publicDir = path.resolve(__dirname, '../../public');
  app.use(express.static(publicDir));

  // Payload size / syntax / dangerous key error handler without leaking stack traces
  app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, _next: NextFunction) => {
    const correlationId = (req as Request & { correlationId?: string }).correlationId ?? 'corr_unknown';
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Submission payload exceeds the 16KB security limit.',
        correlationId,
      });
      return;
    }
    if (err.message === 'DANGEROUS_JSON_KEY' || err instanceof SyntaxError || err.status === 400) {
      res.status(400).json({
        error: 'MALFORMED_OR_UNSAFE_JSON',
        message: 'Request body contains malformed JSON or disallowed prototype properties.',
        correlationId,
      });
      return;
    }
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
      correlationId,
    });
  });

  return { app, store };
}
