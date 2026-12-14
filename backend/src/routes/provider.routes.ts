import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { AppointmentStatus } from '../types/domain';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { hasOverlappingAvailabilityWindows, isValidIanaTimezone, toSeconds } from '../utils/slots';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const updateProviderProfileSchema = z.object({
  business_name: z.string().trim().min(2).max(120).optional(),
  category: z.enum(['clinic', 'salon', 'tutor', 'repair', 'consulting', 'fitness', 'other']).optional(),
  description: z.string().trim().max(1500).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Invalid IANA timezone')
    .optional(),
  auto_confirm_bookings: z.boolean().optional(),
});

const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  category: z.string().trim().min(2).max(80),
  duration_minutes: z.coerce.number().int().min(5).max(480),
  buffer_minutes: z.coerce.number().int().min(0).max(120).default(0),
  price_cents: z.coerce.number().int().min(0),
  currency: z.string().trim().length(3).toUpperCase().default('INR'),
  is_active: z.boolean().default(true),
});

const updateServiceSchema = createServiceSchema.partial();

const serviceIdParamsSchema = z.object({
  serviceId: z.string().uuid(),
});

const replaceAvailabilitySchema = z.object({
  windows: z
    .array(
      z
        .object({
          day_of_week: z.coerce.number().int().min(0).max(6),
          start_time: z.string().regex(timeRegex, 'Use HH:MM 24h format'),
          end_time: z.string().regex(timeRegex, 'Use HH:MM 24h format'),
          is_available: z.boolean().default(true),
        })
        .refine((w) => toSeconds(w.end_time) > toSeconds(w.start_time), {
          message: 'end_time must be after start_time',
        })
    )
    .max(28),
});

const createExceptionSchema = z
  .object({
    exception_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    is_closed: z.boolean().default(true),
    start_time: z.string().regex(timeRegex).nullable().optional(),
    end_time: z.string().regex(timeRegex).nullable().optional(),
    reason: z.string().trim().max(300).nullable().optional(),
  })
  .refine(
    (e) =>
      e.is_closed
        ? !e.start_time && !e.end_time
        : Boolean(e.start_time && e.end_time && toSeconds(e.end_time) > toSeconds(e.start_time)),
    {
      message:
        'Closed dates must omit times; custom open dates require start_time and end_time with end_time > start_time.',
    }
  );

const exceptionIdParamsSchema = z.object({
  exceptionId: z.string().uuid(),
});

const providerAppointmentsQuerySchema = z.object({
  view: z.enum(['incoming', 'upcoming', 'history', 'all']).default('all'),
  status: z.string().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const appointmentIdParamSchema = z.object({
  id: z.string().uuid(),
});

const transitionStatusSchema = z.object({
  status: z.enum(['confirmed', 'rejected', 'in_progress', 'completed', 'no_show', 'cancelled']),
  reason: z.string().trim().max(500).nullable().optional(),
  provider_notes: z.string().trim().max(1000).nullable().optional(),
});

export function createProviderRouter(store: DataStore): Router {
  const router = Router();
  const { authenticate, requireRole, requireProviderProfile } = createAuthMiddleware(store);

  router.use(authenticate, requireRole('provider'), requireProviderProfile);

  router.get('/profile', async (req, res) => {
    sendSuccess(res, req.auth!.provider);
  });

  router.patch('/profile', validateBody(updateProviderProfileSchema), async (req, res, next) => {
    try {
      const updated = await store.updateProviderProfile(req.auth!.provider!.id, req.body);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  });

  router.get('/services', async (req, res, next) => {
    try {
      const services = await store.listProviderServices(req.auth!.provider!.id, false);
      sendSuccess(res, services);
    } catch (err) {
      next(err);
    }
  });

  router.post('/services', validateBody(createServiceSchema), async (req, res, next) => {
    try {
      if (req.auth!.provider!.approval_status === 'rejected' || req.auth!.provider!.approval_status === 'suspended') {
        throw new AppError(403, 'FORBIDDEN_ROLE', 'Suspended or rejected providers cannot create services.');
      }
      const created = await store.createProviderService(req.auth!.provider!.id, req.body);
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/services/:serviceId',
    validateParams(serviceIdParamsSchema),
    validateBody(updateServiceSchema),
    async (req, res, next) => {
      try {
        const updated = await store.updateProviderService(
          req.auth!.provider!.id,
          req.params.serviceId,
          req.body
        );
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/services/:serviceId',
    validateParams(serviceIdParamsSchema),
    async (req, res, next) => {
      try {
        await store.deleteProviderService(req.auth!.provider!.id, req.params.serviceId);
        sendSuccess(res, { deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/availability', async (req, res, next) => {
    try {
      const windows = await store.listProviderAvailability(req.auth!.provider!.id, false);
      sendSuccess(res, windows);
    } catch (err) {
      next(err);
    }
  });

  router.put('/availability', validateBody(replaceAvailabilitySchema), async (req, res, next) => {
    try {
      if (req.auth!.provider!.approval_status === 'rejected' || req.auth!.provider!.approval_status === 'suspended') {
        throw new AppError(403, 'FORBIDDEN_ROLE', 'Suspended or rejected providers cannot modify availability.');
      }
      const { windows } = req.body as z.infer<typeof replaceAvailabilitySchema>;
      if (hasOverlappingAvailabilityWindows(windows)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Availability shifts on the same day of the week cannot overlap.'
        );
      }
      const saved = await store.replaceProviderAvailability(req.auth!.provider!.id, windows);
      sendSuccess(res, saved);
    } catch (err) {
      next(err);
    }
  });

  router.get('/availability/exceptions', async (req, res, next) => {
    try {
      const list = await store.listProviderExceptions(req.auth!.provider!.id);
      sendSuccess(res, list);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/availability/exceptions',
    validateBody(createExceptionSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof createExceptionSchema>;
        const saved = await store.upsertProviderException(req.auth!.provider!.id, {
          exception_date: body.exception_date,
          is_closed: body.is_closed,
          start_time: body.is_closed ? null : (body.start_time ?? null),
          end_time: body.is_closed ? null : (body.end_time ?? null),
          reason: body.reason ?? null,
        });
        sendSuccess(res, saved, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/availability/exceptions/:exceptionId',
    validateParams(exceptionIdParamsSchema),
    async (req, res, next) => {
      try {
        await store.deleteProviderException(req.auth!.provider!.id, req.params.exceptionId);
        sendSuccess(res, { deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/appointments',
    validateQuery(providerAppointmentsQuerySchema),
    async (req, res, next) => {
      try {
        const q = req.query as unknown as z.infer<typeof providerAppointmentsQuerySchema>;
        let statuses: AppointmentStatus[] | undefined;
        if (q.status) {
          const allowed = z.enum([
            'pending',
            'confirmed',
            'in_progress',
            'completed',
            'cancelled',
            'rejected',
            'no_show',
          ]);
          statuses = z.array(allowed).parse(
            q.status
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          );
        }
        const result = await store.listProviderAppointments(req.auth!.provider!.id, {
          view: q.view,
          status: statuses,
          dateFrom: q.dateFrom,
          dateTo: q.dateTo,
          page: q.page,
          limit: q.limit,
        });
        sendSuccess(res, result.items, 200, {
          page: q.page,
          limit: q.limit,
          total: result.total,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/appointments/:id/status',
    validateParams(appointmentIdParamSchema),
    validateBody(transitionStatusSchema),
    async (req, res, next) => {
      try {
        if (req.auth!.provider!.approval_status !== 'approved') {
          throw new AppError(
            403,
            'FORBIDDEN_ROLE',
            'Provider account must be approved before updating appointment statuses.'
          );
        }
        const body = req.body as z.infer<typeof transitionStatusSchema>;
        const updated = await store.transitionAppointmentStatusAtomic({
          appointmentId: req.params.id,
          actorId: req.auth!.userId,
          actorRole: 'provider',
          newStatus: body.status,
          reason: body.reason ?? null,
          providerNotes: body.provider_notes ?? null,
        });
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics', async (req, res, next) => {
    try {
      const stats = await store.getProviderAnalytics(
        req.auth!.provider!.id,
        req.auth!.provider!.timezone
      );
      sendSuccess(res, stats);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
