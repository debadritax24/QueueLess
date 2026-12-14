import { ApiClientError, apiRequest } from '@/lib/api';
import type { UserRole } from '@/types/api';

const BLOCKED_REDIRECT_PATHS = new Set(['/login', '/register', '/auth/callback']);

export function sanitizeRedirectPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  const pathnameOnly = trimmed.split('?')[0]?.split('#')[0] || '';
  if (BLOCKED_REDIRECT_PATHS.has(pathnameOnly)) {
    return null;
  }
  return trimmed;
}

export function getAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  const configuredIsLocal = configured
    ? /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured)
    : false;

  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      return origin;
    }
    if (configured && !configuredIsLocal) {
      return configured;
    }
    return origin;
  }

  if (configured) {
    return configured;
  }

  return 'http://localhost:3000';
}

export function getAuthCallbackUrl(nextPath = '/dashboard/appointments'): string {
  const safeNext = sanitizeRedirectPath(nextPath) ?? '/dashboard/appointments';
  return `${getAppOrigin()}/auth/callback?next=${encodeURIComponent(safeNext)}`;
}

export function getDefaultDashboardPath(role?: UserRole | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'provider') return '/provider';
  return '/dashboard/appointments';
}

export function resolveSafeRoleRedirect(
  redirectPath: string | null | undefined,
  role?: UserRole | null
): string {
  const sanitized = sanitizeRedirectPath(redirectPath);
  if (!sanitized) return getDefaultDashboardPath(role);
  const pathOnly = sanitized.split('?')[0]?.split('#')[0] || '';
  if (pathOnly.startsWith('/admin') && role !== 'admin') {
    return getDefaultDashboardPath(role);
  }
  if (pathOnly.startsWith('/provider') && role !== 'provider') {
    return getDefaultDashboardPath(role);
  }
  return sanitized;
}

export async function resolveLoginEmail(identifier: string): Promise<string> {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Enter your username or email address.');
  }

  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  try {
    const res = await apiRequest<{ email: string }>('/auth/resolve-identifier', {
      method: 'POST',
      body: JSON.stringify({ identifier: trimmed }),
    });
    return res.data.email;
  } catch (err) {
    if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) {
      throw new Error('Invalid username or password.');
    }
    throw new Error(
      'Username lookup requires the QueueLess backend API. Start the backend server or sign in with your email address.'
    );
  }
}

export async function checkRegistrationAvailability(params: {
  email?: string;
  username?: string;
}): Promise<{ emailAvailable: boolean; usernameAvailable: boolean }> {
  const query = new URLSearchParams();
  if (params.email?.trim()) query.set('email', params.email.trim().toLowerCase());
  if (params.username?.trim()) query.set('username', params.username.trim().toLowerCase());

  if (!query.toString()) {
    return { emailAvailable: true, usernameAvailable: true };
  }

  try {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(3000)
        : undefined;
    const res = await apiRequest<{ emailAvailable: boolean; usernameAvailable: boolean }>(
      `/auth/check-availability?${query.toString()}`,
      { signal }
    );
    return res.data;
  } catch {
    // Do not block Supabase registration if optional pre-check backend is unreachable
    return { emailAvailable: true, usernameAvailable: true };
  }
}
