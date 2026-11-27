import { Response } from 'express';
import { ErrorCode } from './errors';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: PaginationMeta
): void {
  const payload: {
    success: true;
    data: T;
    meta?: PaginationMeta;
  } = {
    success: true,
    data,
  };

  if (meta) {
    payload.meta = meta;
  }

  res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: ErrorCode,
  message: string,
  requestId: string,
  details?: unknown[]
): void {
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details: details ?? [],
      requestId,
    },
  });
}
