import { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const reqId = (req.headers['x-request-id'] as string | undefined) || `req_${crypto.randomBytes(6).toString('hex')}`;
  req.requestId = reqId;
  res.setHeader('x-request-id', reqId);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      const durationMs = Date.now() - startedAt;
      console.log(
        JSON.stringify({
          level: 'info',
          requestId: reqId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs,
        })
      );
    }
  });

  next();
}
