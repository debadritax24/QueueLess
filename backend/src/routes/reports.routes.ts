import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { sendSuccess } from '../utils/response';

const createReportSchema = z
  .object({
    target_type: z.enum(['provider', 'customer', 'appointment', 'service']),
    target_provider_id: z.string().uuid().nullable().optional(),
    target_user_id: z.string().uuid().nullable().optional(),
    target_appointment_id: z.string().uuid().nullable().optional(),
    reason_category: z.enum([
      'no_show_abuse',
      'inappropriate_behavior',
      'spam',
      'fraud',
      'scheduling_abuse',
      'other',
    ]),
    description: z.string().trim().min(10).max(2000),
  })
  .refine(
    (r) => Boolean(r.target_provider_id || r.target_user_id || r.target_appointment_id),
    {
      message: 'At least one target ID (provider, user, or appointment) must be specified.',
    }
  );

export function createReportsRouter(store: DataStore): Router {
  const router = Router();
  const { authenticate } = createAuthMiddleware(store);

  router.post('/', authenticate, validateBody(createReportSchema), async (req, res, next) => {
    try {
      const report = await store.createActivityReport(req.auth!.userId, req.body);
      sendSuccess(res, report, 201);
    } catch (err) {
      next(err);
    }
  });

  router.get('/mine', authenticate, async (req, res, next) => {
    try {
      const reports = await store.listMyReports(req.auth!.userId);
      sendSuccess(res, reports);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
