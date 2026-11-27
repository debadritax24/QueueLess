import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { AppointmentStatus } from '../types/domain';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';

const appointmentStatusEnum = z.enum([
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'rejected',
  'no_show',
]);

const createAppointmentSchema = z.object({
  provider_id: z.string().uuid(),
  service_id: z.string().uuid(),
  start_at: z.string().datetime({ offset: true }),
  customer_notes: z.string().trim().max(1000).nullable().optional(),
});

const listAppointmentsQuerySchema = z.object({
  scope: z.enum(['upcoming', 'past', 'all']).default('all'),
  status: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const rescheduleSchema = z.object({
  new_start_at: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(500).nullable().optional(),
});

const cancelSchema = z.object({
  reason: z.string().trim().max(500).nullable().optional(),
});

export function createAppointmentsRouter(store: DataStore): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(store);

  router.post(
    '/',
    authenticate,
    requireRole('customer'),
    validateBody(createAppointmentSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof createAppointmentSchema>;
        const created = await store.createAppointmentAtomic({
          customerId: req.auth!.userId,
          providerId: body.provider_id,
          serviceId: body.service_id,
          startAt: body.start_at,
          customerNotes: body.customer_notes ?? null,
        });
        sendSuccess(res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/',
    authenticate,
    requireRole('customer'),
    validateQuery(listAppointmentsQuerySchema),
    async (req, res, next) => {
      try {
        const q = req.query as unknown as z.infer<typeof listAppointmentsQuerySchema>;
        let statuses: AppointmentStatus[] | undefined;
        if (q.status) {
          const parsed = q.status
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          statuses = z.array(appointmentStatusEnum).parse(parsed);
        }

        const result = await store.listCustomerAppointments(req.auth!.userId, {
          scope: q.scope,
          status: statuses,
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

  router.get(
    '/:id',
    authenticate,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const details = await store.getAppointmentWithDetails(req.params.id);
        if (!details) {
          throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
        }

        const role = req.auth!.profile.role;
        const userId = req.auth!.userId;
        const provider = await store.getProviderById(details.appointment.provider_id);

        const isAllowed =
          role === 'admin' ||
          details.appointment.customer_id === userId ||
          provider?.user_id === userId;

        if (!isAllowed) {
          throw new AppError(403, 'FORBIDDEN_RESOURCE', 'You do not have permission to view this appointment.');
        }

        sendSuccess(res, details);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id/reschedule',
    authenticate,
    requireRole('customer'),
    validateParams(idParamSchema),
    validateBody(rescheduleSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof rescheduleSchema>;
        const updated = await store.rescheduleAppointmentAtomic({
          appointmentId: req.params.id,
          actorId: req.auth!.userId,
          newStartAt: body.new_start_at,
          reason: body.reason ?? null,
        });
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id/cancel',
    authenticate,
    requireRole('customer'),
    validateParams(idParamSchema),
    validateBody(cancelSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof cancelSchema>;
        const updated = await store.transitionAppointmentStatusAtomic({
          appointmentId: req.params.id,
          actorId: req.auth!.userId,
          actorRole: 'customer',
          newStatus: 'cancelled',
          reason: body.reason ?? 'Cancelled by customer',
        });
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
