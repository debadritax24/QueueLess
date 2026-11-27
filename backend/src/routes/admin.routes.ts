import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { AppointmentStatus } from '../types/domain';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';

const usersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['customer', 'provider', 'admin']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const userIdParamSchema = z.object({ userId: z.string().uuid() });
const userStatusSchema = z.object({ is_active: z.boolean() });

const providersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  approvalStatus: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
  category: z.enum(['clinic', 'salon', 'tutor', 'repair', 'consulting', 'fitness', 'other']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const providerIdParamSchema = z.object({ providerId: z.string().uuid() });
const providerApprovalSchema = z.object({
  approval_status: z.enum(['approved', 'rejected', 'suspended']),
  status_reason: z.string().trim().max(500).nullable().optional(),
});

const appointmentsQuerySchema = z.object({
  providerId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  status: z.string().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const appointmentIdParamSchema = z.object({ id: z.string().uuid() });
const adminCancelSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const reportsQuerySchema = z.object({
  status: z.enum(['open', 'under_review', 'resolved', 'dismissed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const reportIdParamSchema = z.object({ reportId: z.string().uuid() });
const updateReportSchema = z.object({
  status: z.enum(['open', 'under_review', 'resolved', 'dismissed']),
  admin_notes: z.string().trim().max(2000).nullable().optional(),
});

export function createAdminRouter(store: DataStore): Router {
  const router = Router();
  const { authenticate, requireRole } = createAuthMiddleware(store);

  router.use(authenticate, requireRole('admin'));

  router.get('/overview', async (_req, res, next) => {
    try {
      const overview = await store.getAdminOverview();
      sendSuccess(res, overview);
    } catch (err) {
      next(err);
    }
  });

  router.get('/users', validateQuery(usersQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof usersQuerySchema>;
      const result = await store.listUsersAdmin(q);
      sendSuccess(res, result.items, 200, {
        page: q.page,
        limit: q.limit,
        total: result.total,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/users/:userId/status',
    validateParams(userIdParamSchema),
    validateBody(userStatusSchema),
    async (req, res, next) => {
      try {
        const { userId } = req.params;
        const { is_active } = req.body as z.infer<typeof userStatusSchema>;
        if (userId === req.auth!.userId && !is_active) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Administrators cannot suspend their own account.');
        }
        const updated = await store.updateUserActiveAdmin(userId, is_active);
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/providers', validateQuery(providersQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof providersQuerySchema>;
      const result = await store.listProvidersAdmin(q);
      sendSuccess(res, result.items, 200, {
        page: q.page,
        limit: q.limit,
        total: result.total,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/providers/:providerId/approval',
    validateParams(providerIdParamSchema),
    validateBody(providerApprovalSchema),
    async (req, res, next) => {
      try {
        const { approval_status, status_reason } = req.body as z.infer<
          typeof providerApprovalSchema
        >;
        const updated = await store.updateProviderApprovalAdmin(
          req.params.providerId,
          req.auth!.userId,
          approval_status,
          status_reason ?? null
        );
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/appointments', validateQuery(appointmentsQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof appointmentsQuerySchema>;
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
      const result = await store.listAppointmentsAdmin({
        providerId: q.providerId,
        customerId: q.customerId,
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
  });

  router.patch(
    '/appointments/:id/cancel',
    validateParams(appointmentIdParamSchema),
    validateBody(adminCancelSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof adminCancelSchema>;
        const updated = await store.transitionAppointmentStatusAtomic({
          appointmentId: req.params.id,
          actorId: req.auth!.userId,
          actorRole: 'admin',
          newStatus: 'cancelled',
          reason: body.reason,
        });
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/reports', validateQuery(reportsQuerySchema), async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof reportsQuerySchema>;
      const result = await store.listReportsAdmin(q);
      sendSuccess(res, result.items, 200, {
        page: q.page,
        limit: q.limit,
        total: result.total,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/reports/:reportId',
    validateParams(reportIdParamSchema),
    validateBody(updateReportSchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof updateReportSchema>;
        const updated = await store.updateReportAdmin(req.params.reportId, req.auth!.userId, body);
        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
