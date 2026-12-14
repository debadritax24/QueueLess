import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@/lib/auth';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

function getRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  if (forwardedHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(forwardedHost)) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  const nextOrigin = request.nextUrl.origin;
  if (nextOrigin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(nextOrigin)) {
    return nextOrigin;
  }

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSiteUrl) {
    return configuredSiteUrl.replace(/\/+$/, '');
  }

  return nextOrigin || 'http://localhost:3000';
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = getRequestOrigin(request);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const typeParam = searchParams.get('type');
  const errorDesc = searchParams.get('error_description') || searchParams.get('error');

  const safeNext = sanitizeRedirectPath(searchParams.get('next')) ?? '/dashboard/appointments';
  const loginErrorUrl = (message: string) => {
    const target = new URL('/login', origin);
    target.searchParams.set('error', message);
    return target;
  };

  if (errorDesc) {
    return NextResponse.redirect(loginErrorUrl(errorDesc));
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !url ||
    !anonKey ||
    url.includes('your-project-ref') ||
    anonKey.includes('your-supabase') ||
    anonKey.startsWith('sbsb_') ||
    anonKey.startsWith('sb_secret_') ||
    anonKey === '__INVALID_SECRET_KEY_IN_PUBLIC_ENV__'
  ) {
    return NextResponse.redirect(
      loginErrorUrl('Supabase public anon/publishable credentials are not properly configured in root .env.')
    );
  }

  const destination =
    typeParam === 'recovery' && !searchParams.get('next') ? '/reset-password' : safeNext;
  const successUrl = new URL(destination, origin);
  const response = NextResponse.redirect(successUrl);

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(loginErrorUrl(error.message));
    }
    return response;
  }

  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });
    if (error) {
      return NextResponse.redirect(loginErrorUrl(error.message));
    }
    return response;
  }

  return NextResponse.redirect(
    loginErrorUrl('Invalid or expired authentication callback link. Please try signing in again.')
  );
}
