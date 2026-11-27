import { Router } from 'express';
import { DataStore } from '../repositories/dataStore';
import { sendSuccess } from '../utils/response';

export function createHealthRouter(store: DataStore): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const dbOk = await store.healthCheck();
      sendSuccess(res, {
        status: 'ok',
        database: dbOk ? 'connected' : 'not_configured_or_unreachable',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
