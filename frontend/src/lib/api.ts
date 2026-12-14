import { getSupabaseBrowserClient } from './supabase/client';

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // Server-side Next.js functions call the Express service via the Vercel service binding (`BACKEND_URL`).
  if (typeof window === 'undefined' && process.env.BACKEND_URL) {
    const boundRoot = process.env.BACKEND_URL.endsWith('/')
      ? process.env.BACKEND_URL
      : `${process.env.BACKEND_URL}/`;
    return new URL(`api/v1${normalizedPath}`, boundRoot).toString();
  }

  const explicitBase =
    process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  if (explicitBase) {
    const trimmed = explicitBase.endsWith('/')
      ? explicitBase.slice(0, -1)
      : explicitBase;
    return `${trimmed}${normalizedPath}`;
  }

  if (typeof window !== 'undefined') {
    return `/api/v1${normalizedPath}`;
  }

  return `http://localhost:4000/api/v1${normalizedPath}`;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown[];

  constructor(status: number, code: string, message: string, details?: unknown[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<{ data: T; meta?: ApiMeta }> {
  const { auth = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  if (auth) {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        reqHeaders.set('Authorization', `Bearer ${session.access_token}`);
      }
    }
  }

  const signal =
    rest.signal ??
    (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(15000)
      : undefined);

  const response = await fetch(buildApiUrl(path), {
    ...rest,
    headers: reqHeaders,
    signal,
    cache: 'no-store',
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new ApiClientError(
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? `Request failed (${response.status})`,
      payload?.error?.details
    );
  }

  return { data: payload.data as T, meta: payload.meta as ApiMeta | undefined };
}
