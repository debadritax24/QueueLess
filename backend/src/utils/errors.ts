export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN_ROLE'
  | 'FORBIDDEN_RESOURCE'
  | 'ACCOUNT_SUSPENDED'
  | 'NOT_FOUND'
  | 'SLOT_CONFLICT'
  | 'DUPLICATE_RESOURCE'
  | 'INVALID_STATUS_TRANSITION'
  | 'OUTSIDE_AVAILABILITY'
  | 'PROVIDER_UNAVAILABLE'
  | 'SERVICE_UNAVAILABLE'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown[];

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: unknown[]
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface PostgresLikeError {
  code?: string;
  message?: string;
  details?: string;
}

export function mapDatabaseError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const pgErr = err as PostgresLikeError;
  const msg = pgErr?.message ?? 'Unexpected database error';

  if (pgErr?.code === '23P01' || msg.includes('SLOT_CONFLICT')) {
    return new AppError(
      409,
      'SLOT_CONFLICT',
      stripErrorPrefix(msg, 'SLOT_CONFLICT') || 'The selected appointment slot is no longer available.'
    );
  }

  if (pgErr?.code === '23505') {
    return new AppError(409, 'DUPLICATE_RESOURCE', 'A record with those unique details already exists.');
  }

  if (pgErr?.code === '23503') {
    return new AppError(404, 'NOT_FOUND', 'The referenced target record does not exist.');
  }

  if (pgErr?.code === '22P02' || pgErr?.code === '22023') {
    return new AppError(400, 'VALIDATION_ERROR', 'Invalid identifier, timezone, or input format.');
  }

  if (msg.includes('OUTSIDE_AVAILABILITY')) {
    return new AppError(422, 'OUTSIDE_AVAILABILITY', stripErrorPrefix(msg, 'OUTSIDE_AVAILABILITY'));
  }

  if (msg.includes('INVALID_STATUS_TRANSITION')) {
    return new AppError(
      422,
      'INVALID_STATUS_TRANSITION',
      stripErrorPrefix(msg, 'INVALID_STATUS_TRANSITION')
    );
  }

  if (msg.includes('PROVIDER_UNAVAILABLE')) {
    return new AppError(422, 'PROVIDER_UNAVAILABLE', stripErrorPrefix(msg, 'PROVIDER_UNAVAILABLE'));
  }

  if (msg.includes('SERVICE_UNAVAILABLE')) {
    return new AppError(422, 'SERVICE_UNAVAILABLE', stripErrorPrefix(msg, 'SERVICE_UNAVAILABLE'));
  }

  if (msg.includes('FORBIDDEN_RESOURCE') || msg.includes('FORBIDDEN_ACTION')) {
    return new AppError(
      403,
      'FORBIDDEN_RESOURCE',
      stripErrorPrefix(msg, msg.includes('FORBIDDEN_ACTION') ? 'FORBIDDEN_ACTION' : 'FORBIDDEN_RESOURCE')
    );
  }

  if (msg.includes('FORBIDDEN_ROLE')) {
    return new AppError(403, 'FORBIDDEN_ROLE', stripErrorPrefix(msg, 'FORBIDDEN_ROLE'));
  }

  if (msg.includes('ACCOUNT_SUSPENDED')) {
    return new AppError(403, 'ACCOUNT_SUSPENDED', stripErrorPrefix(msg, 'ACCOUNT_SUSPENDED'));
  }

  if (msg.includes('NOT_FOUND')) {
    return new AppError(404, 'NOT_FOUND', stripErrorPrefix(msg, 'NOT_FOUND'));
  }

  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}

function stripErrorPrefix(message: string, prefix: string): string {
  const token = `${prefix}:`;
  const idx = message.indexOf(token);
  if (idx === -1) return message;
  return message.slice(idx + token.length).trim();
}
