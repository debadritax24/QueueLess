import { Router } from 'express';
import { z } from 'zod';
import { createAuthMiddleware } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { DataStore } from '../repositories/dataStore';
import { sendSuccess } from '../utils/response';

const createReportSchema = z
  .object({
    target_type: z.enum(['provider', 'customer', 'appointment']),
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
  .superRefine((r, ctx) => {
    if (r.target_type === 'provider') {
      if (!r.target_provider_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['target_provider_id'],
          message: 'target_provider_id is required when target_type is provider.',
        });
      }
      if (r.target_user_id || r.target_appointment_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Only target_provider_id may be supplied when target_type is provider.',
        });
      }
    } else if (r.target_type === 'customer') {
      if (!r.target_user_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['target_user_id'],
          message: 'target_user_id is required when target_type is customer.',
        });
      }
      if (r.target_provider_id || r.target_appointment_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Only target_user_id may be supplied when target_type is customer.',
        });
      }
    } else if (r.target_type === 'appointment') {
      if (!r.target_appointment_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['target_appointment_id'],
          message: 'target_appointment_id is required when target_type is appointment.',
        });
      }
      if (r.target_provider_id || r.target_user_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Only target_appointment_id may be supplied when target_type is appointment.',
        });
      }
    }
  });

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
