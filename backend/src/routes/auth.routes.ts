import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { AppError } from '../utils/errors';
import { sendError, sendSuccess } from '../utils/response';
import { isValidIanaTimezone } from '../utils/slots';

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, 'Username must be 3-30 characters (letters, numbers, ., _, -)');

const resolveIdentifierSchema = z.object({
  identifier: usernameSchema,
});

const checkAvailabilitySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').optional(),
  username: usernameSchema.optional(),
});

const safeHttpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid URL')
  .refine((val) => {
    try {
      const protocol = new URL(val).protocol;
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Avatar URL must use http:// or https://');

const updateMeSchema = z.object({
  username: usernameSchema.optional(),
  full_name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Invalid IANA timezone')
    .optional(),
  avatar_url: safeHttpUrlSchema.nullable().optional(),
});

const providerOnboardingSchema = z.object({
  business_name: z.string().trim().min(2).max(120),
  category: z.enum(['clinic', 'salon', 'tutor', 'repair', 'consulting', 'fitness', 'other']),
  description: z.string().trim().max(1500).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Invalid IANA timezone')
    .default('Asia/Kolkata'),
  auto_confirm_bookings: z.boolean().default(false),
});

export function createAuthRouter(store: DataStore): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(store);

  const authLookupLimiter =
    process.env.NODE_ENV === 'test'
      ? (_req: Parameters<Router>[0], _res: Parameters<Router>[1], next: () => void) => next()
      : rateLimit({
          windowMs: 60 * 1000,
          max: 20,
          standardHeaders: true,
          legacyHeaders: false,
          validate: false,
          keyGenerator: (req) =>
            req.headers['x-vercel-forwarded-for']?.toString().split(',')[0]?.trim() ||
            req.headers['x-real-ip']?.toString().trim() ||
            req.ip ||
            'unknown',
          handler: (req, res) => {
            sendError(
              res,
              429,
              'TOO_MANY_REQUESTS',
              'Too many auth lookup requests. Please wait a minute before trying again.',
              req.requestId || 'unknown'
            );
          },
        });

  router.post(
    '/resolve-identifier',
    authLookupLimiter,
    validateBody(resolveIdentifierSchema),
    async (req, res, next) => {
      try {
        const email = await store.resolveEmailByIdentifier(req.body.identifier);
        if (!email) {
          throw new AppError(404, 'NOT_FOUND', 'No account matches that username.');
        }
        sendSuccess(res, { email });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/check-availability',
    authLookupLimiter,
    validateQuery(checkAvailabilitySchema),
    async (req, res, next) => {
      try {
        const query = req.query as { email?: string; username?: string };
        const result = await store.checkRegistrationAvailability({
          email: query.email,
          username: query.username,
        });
        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const profile = req.auth!.profile;
      const provider =
        profile.role === 'provider' ? await store.getProviderByUserId(profile.id) : null;
      sendSuccess(res, { profile, provider });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me', authenticate, validateBody(updateMeSchema), async (req, res, next) => {
    try {
      const updated = await store.updateProfile(req.auth!.userId, req.body);
      sendSuccess(res, { profile: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/provider-onboarding',
    authenticate,
    requireRole('provider'),
    validateBody(providerOnboardingSchema),
    async (req, res, next) => {
      try {
        const provider = await store.upsertProviderOnboarding(req.auth!.userId, req.body);
        sendSuccess(res, provider, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
