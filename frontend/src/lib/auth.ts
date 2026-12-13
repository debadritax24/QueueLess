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

export function getDefaultDashboardPath(role?: UserRole | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'provider') return '/provider';
  return '/dashboard/appointments';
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
    if (err instanceof ApiClientError && err.status === 404) {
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
    const res = await apiRequest<{ emailAvailable: boolean; usernameAvailable: boolean }>(
      `/auth/check-availability?${query.toString()}`
    );
    return res.data;
  } catch {
    // Do not block Supabase registration if optional pre-check backend is unreachable
    return { emailAvailable: true, usernameAvailable: true };
  }
}

export interface DemoAccountOption {
  role: UserRole;
  badge: string;
  label: string;
  username: string;
  email: string;
  hint: string;
}

export const DEMO_ACCOUNT_PASSWORD = 'QueueLess123!';

export const DEMO_ACCOUNTS: readonly DemoAccountOption[] = [
  {
    role: 'customer',
    badge: 'Customer',
    label: 'Ananya Sharma',
    username: 'ananya',
    email: 'customer@queueless.demo',
    hint: 'Book & manage appointments',
  },
  {
    role: 'provider',
    badge: 'Provider',
    label: 'Indiranagar Dental Studio',
    username: 'kavya_clinic',
    email: 'clinic@queueless.demo',
    hint: 'Approved clinic studio',
  },
  {
    role: 'provider',
    badge: 'Provider',
    label: 'Bandra Botanics Salon',
    username: 'rohan_salon',
    email: 'salon@queueless.demo',
    hint: 'Auto-confirm salon studio',
  },
  {
    role: 'admin',
    badge: 'Admin',
    label: 'Platform Admin',
    username: 'admin',
    email: 'admin@queueless.demo',
    hint: 'Approvals & moderation',
  },
] as const;
