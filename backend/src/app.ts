import cors from 'cors';
import express, { Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { AppEnv } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestContext } from './middleware/requestContext';
import { DataStore } from './repositories/dataStore';
import { createAdminRouter } from './routes/admin.routes';
import { createAppointmentsRouter } from './routes/appointments.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createHealthRouter } from './routes/health.routes';
import { createProviderRouter } from './routes/provider.routes';
import { createPublicRouter } from './routes/public.routes';
import { createReportsRouter } from './routes/reports.routes';
import { AppError } from './utils/errors';
import { sendError } from './utils/response';

export interface CreateAppOptions {
  env: AppEnv;
  store: DataStore;
  disableRateLimit?: boolean;
}

export function createApp({ env, store, disableRateLimit = false }: CreateAppOptions): Express {
  const app = express();

  app.set('trust proxy', 2);
  app.use(helmet());

  const vercelOrigins = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((host): host is string => Boolean(host))
    .map((host) => (host.startsWith('http') ? host : `https://${host}`));

  const allowedOrigins = Array.from(
    new Set([
      ...env.FRONTEND_ORIGIN.split(',')
        .map((o) => o.trim())
        .filter(Boolean),
      ...vercelOrigins,
    ])
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: false, credentials: true });
        return;
      }

      const forwardedHost = req.headers['x-forwarded-host'];
      const host = Array.isArray(forwardedHost)
        ? forwardedHost[0]
        : forwardedHost || req.headers.host;
      const isSameHost =
        typeof host === 'string' &&
        (origin === `https://${host}` || origin === `http://${host}`);

      if (allowedOrigins.includes(origin) || isSameHost) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      callback(new AppError(403, 'FORBIDDEN_ROLE', `Origin ${origin} not allowed by CORS`));
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(requestContext);

  if (!disableRateLimit && env.NODE_ENV !== 'test') {
    app.use(
      '/api/v1',
      rateLimit({
        windowMs: 60 * 1000,
        max: 120,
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
            'Too many requests. Please wait a moment and try again.',
            req.requestId || 'unknown'
          );
        },
      })
    );
  }

  app.use('/api/v1/health', createHealthRouter(store));
  app.use('/api/v1/auth', createAuthRouter(store));
  app.use('/api/v1', createPublicRouter(store));
  app.use('/api/v1/appointments', createAppointmentsRouter(store));
  app.use('/api/v1/provider', createProviderRouter(store));
  app.use('/api/v1/reports', createReportsRouter(store));
  app.use('/api/v1/admin', createAdminRouter(store));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
