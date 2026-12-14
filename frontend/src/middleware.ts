import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = ['/dashboard', '/provider', '/admin'];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAdminRoute = pathname.startsWith('/admin');

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const url = rawUrl ? rawUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '') : rawUrl;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !url ||
    !anonKey ||
    url.includes('your-project-ref') ||
    anonKey.includes('your-supabase')
  ) {
    if (isAdminRoute) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  if (anonKey.startsWith('sbsb_') || anonKey.startsWith('sb_secret_') || anonKey === '__INVALID_SECRET_KEY_IN_PUBLIC_ENV__') {
    if (isProtected) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const redirectWithCookies = (targetUrl: URL) => {
    const redirectResponse = NextResponse.redirect(targetUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  };

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>
      ) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  let userId: string | null = null;
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  if (isProtected && !userId) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', `${pathname}${search}`);
    return redirectWithCookies(loginUrl);
  }

  if (isProtected && userId) {
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', userId)
      .maybeSingle();

    if (userProfile && !userProfile.is_active) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set(
        'error',
        'Your account has been suspended by an administrator.'
      );
      return redirectWithCookies(loginUrl);
    }

    if (isAdminRoute && (!userProfile || userProfile.role !== 'admin')) {
      const fallbackPath =
        userProfile?.role === 'provider' ? '/provider' : '/dashboard/appointments';
      return redirectWithCookies(new URL(fallbackPath, request.url));
    }
  }

  return response;
}

export const config = {
  runtime: 'nodejs',
  matcher: ['/dashboard/:path*', '/provider/:path*', '/admin/:path*'],
};
