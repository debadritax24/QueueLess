import { Router } from 'express';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { generateAvailableSlots } from '../utils/slots';

const providersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(['clinic', 'salon', 'tutor', 'repair', 'consulting', 'fitness', 'other']).optional(),
  city: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const servicesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  city: z.string().trim().max(100).optional(),
  minPriceCents: z.coerce.number().int().min(0).optional(),
  maxPriceCents: z.coerce.number().int().min(0).optional(),
  maxDuration: z.coerce.number().int().min(5).max(480).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'duration_asc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const slotsParamsSchema = z.object({
  providerId: z.string().uuid(),
});

const slotsQuerySchema = z.object({
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(2000),
});

export function createPublicRouter(store: DataStore): Router {
  const router = Router();
  const { optionalAuthenticate } = createAuthMiddleware(store);

  router.get('/providers', validateQuery(providersQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof providersQuerySchema>;
      const result = await store.listApprovedProviders(q);
      const safeItems = result.items.map(
        ({ user_id: _u, reviewed_by: _rb, reviewed_at: _ra, status_reason: _sr, ...pub }) => pub
      );
      sendSuccess(res, safeItems, 200, {
        page: q.page,
        limit: q.limit,
        total: result.total,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/providers/:slugOrId', optionalAuthenticate, async (req, res, next) => {
    try {
      const provider = await store.getProviderBySlugOrId(req.params.slugOrId);
      if (!provider) {
        throw new AppError(404, 'NOT_FOUND', 'Service provider not found.');
      }

      const isOwnerOrAdmin =
        req.auth?.profile.role === 'admin' || req.auth?.userId === provider.user_id;

      const ownerProfile = isOwnerOrAdmin ? null : await store.getProfileById(provider.user_id);
      const isPubliclyAvailable =
        provider.approval_status === 'approved' && Boolean(ownerProfile?.is_active);

      if (!isPubliclyAvailable && !isOwnerOrAdmin) {
        throw new AppError(404, 'NOT_FOUND', 'Service provider not found.');
      }

      const [services, availability] = await Promise.all([
        store.listProviderServices(provider.id, !isOwnerOrAdmin),
        store.listProviderAvailability(provider.id, true),
      ]);

      const safeProvider = isOwnerOrAdmin
        ? provider
        : {
            id: provider.id,
            business_name: provider.business_name,
            slug: provider.slug,
            category: provider.category,
            description: provider.description,
            address: provider.address,
            city: provider.city,
            phone: provider.phone,
            timezone: provider.timezone,
            approval_status: provider.approval_status,
            auto_confirm_bookings: provider.auto_confirm_bookings,
            created_at: provider.created_at,
            updated_at: provider.updated_at,
          };

      sendSuccess(res, { provider: safeProvider, services, availability });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/providers/:providerId/slots',
    validateParams(slotsParamsSchema),
    validateQuery(slotsQuerySchema),
    async (req, res, next) => {
      try {
        const { providerId } = req.params;
        const { serviceId, date } = req.query as unknown as z.infer<typeof slotsQuerySchema>;

        const provider = await store.getProviderById(providerId);
        if (!provider || provider.approval_status !== 'approved') {
          throw new AppError(404, 'NOT_FOUND', 'Approved service provider not found.');
        }

        const ownerProfile = await store.getProfileById(provider.user_id);
        if (!ownerProfile?.is_active) {
          throw new AppError(404, 'NOT_FOUND', 'Approved service provider not found.');
        }

        const service = await store.getServiceById(serviceId);
        if (!service || service.provider_id !== providerId || !service.is_active) {
          throw new AppError(404, 'NOT_FOUND', 'Active service not found for this provider.');
        }

        const dayLocal = DateTime.fromISO(date, { zone: provider.timezone });
        if (!dayLocal.isValid) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Invalid date or provider timezone.');
        }

        const rangeStartIso = dayLocal.startOf('day').toUTC().toISO()!;
        const rangeEndIso = dayLocal
          .endOf('day')
          .plus({ minutes: service.buffer_minutes })
          .toUTC()
          .toISO()!;

        const [weeklyWindows, exception, existingAppointments] = await Promise.all([
          store.listProviderAvailability(providerId, true),
          store.getProviderExceptionByDate(providerId, date),
          store.listProviderAppointmentsForDateRange(providerId, rangeStartIso, rangeEndIso),
        ]);

        const slots = generateAvailableSlots({
          date,
          timezone: provider.timezone,
          durationMinutes: service.duration_minutes,
          bufferMinutes: service.buffer_minutes,
          weeklyWindows,
          exception,
          existingAppointments,
        });

        sendSuccess(res, {
          provider_id: providerId,
          service_id: serviceId,
          date,
          timezone: provider.timezone,
          duration_minutes: service.duration_minutes,
          buffer_minutes: service.buffer_minutes,
          slots,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/services', validateQuery(servicesQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof servicesQuerySchema>;
      const result = await store.listPublicServices(q);
      sendSuccess(res, result.items, 200, {
        page: q.page,
        limit: q.limit,
        total: result.total,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/contact', validateBody(contactSchema), async (req, res) => {
    const body = req.body as z.infer<typeof contactSchema>;
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[QueueLess Contact] Inquiry from ${body.email}: ${body.subject}`);
    }
    sendSuccess(
      res,
      {
        received: true,
        submitted_at: new Date().toISOString(),
        ticket_id: `QL-${Date.now().toString(36).toUpperCase()}`,
      },
      201
    );
  });

  return router;
}
