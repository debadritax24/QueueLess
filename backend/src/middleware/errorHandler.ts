import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';

export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    404,
    'NOT_FOUND',
    `Route ${req.method} ${req.originalUrl} does not exist.`,
    req.requestId || 'unknown'
  );
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId || 'unknown';

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, requestId, err.details);
    return;
  }

  if (err instanceof ZodError) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Validation error.',
      requestId,
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
    return;
  }

  const bodyParserErr = err as { type?: string; status?: number };
  if (err instanceof SyntaxError && (bodyParserErr.status === 400 || bodyParserErr.type === 'entity.parse.failed')) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON request body.', requestId);
    return;
  }

  if (bodyParserErr?.type === 'entity.too.large' || bodyParserErr?.status === 413) {
    sendError(res, 413, 'VALIDATION_ERROR', 'Request payload exceeds maximum allowed size.', requestId);
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[QueueLess Error] requestId=${requestId}`, err);
  }

  sendError(
    res,
    500,
    'INTERNAL_ERROR',
    'An unexpected internal server error occurred.',
    requestId
  );
}
