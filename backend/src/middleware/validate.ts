import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodType, ZodTypeDef } from 'zod';
import { AppError } from '../utils/errors';

export function validateBody<T>(schema: ZodType<T, ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Request body validation failed.',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
        return;
      }
      next(err);
    }
  };
}

export function validateQuery<T>(schema: ZodType<T, ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.query = schema.parse(req.query) as Request['query'];
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Query parameter validation failed.',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
        return;
      }
      next(err);
    }
  };
}

export function validateParams<T>(schema: ZodType<T, ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.params = schema.parse(req.params) as Request['params'];
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Route parameter validation failed.',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
        return;
      }
      next(err);
    }
  };
}
