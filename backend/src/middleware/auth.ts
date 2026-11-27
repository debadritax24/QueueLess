import { NextFunction, Request, Response } from 'express';
import { DataStore } from '../repositories/dataStore';
import { Profile, ServiceProvider, UserRole } from '../types/domain';
import { AppError } from '../utils/errors';

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: Profile;
  provider?: ServiceProvider | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}

export function createAuthMiddleware(store: DataStore) {
  const authenticate = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Authorization Bearer token.');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication token cannot be empty.');
      }

      const authUser = await store.verifyAuthToken(token);
      if (!authUser) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
      }

      const profile = await store.getProfileById(authUser.id);
      if (!profile) {
        throw new AppError(401, 'UNAUTHORIZED', 'User profile not found.');
      }

      if (!profile.is_active) {
        throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended by an administrator.');
      }

      req.auth = {
        userId: authUser.id,
        email: authUser.email,
        profile,
      };
      next();
    } catch (err) {
      next(err);
    }
  };

  const optionalAuthenticate = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    try {
      const token = authHeader.slice('Bearer '.length).trim();
      const authUser = token ? await store.verifyAuthToken(token) : null;
      if (authUser) {
        const profile = await store.getProfileById(authUser.id);
        if (profile && profile.is_active) {
          req.auth = { userId: authUser.id, email: authUser.email, profile };
        }
      }
    } catch {
      // Optional auth ignores malformed token and proceeds anonymously
    }
    next();
  };

  const requireRole = (...allowedRoles: UserRole[]) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
      if (!req.auth) {
        next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
        return;
      }
      if (!allowedRoles.includes(req.auth.profile.role)) {
        next(
          new AppError(
            403,
            'FORBIDDEN_ROLE',
            `Role '${req.auth.profile.role}' is not permitted to access this resource.`
          )
        );
        return;
      }
      next();
    };
  };

  const requireProviderProfile = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.auth) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      }
      if (req.auth.profile.role !== 'provider') {
        throw new AppError(403, 'FORBIDDEN_ROLE', 'Provider role is required.');
      }
      const provider = await store.getProviderByUserId(req.auth.userId);
      if (!provider) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'Provider onboarding profile not completed yet. Complete onboarding first.'
        );
      }
      req.auth.provider = provider;
      next();
    } catch (err) {
      next(err);
    }
  };

  return { authenticate, optionalAuthenticate, requireRole, requireProviderProfile };
}
