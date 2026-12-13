import { NextResponse, type NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

const FORWARDED_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'accept',
  'x-request-id',
  'x-forwarded-for',
  'x-real-ip',
  'user-agent',
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'cache-control',
  'x-request-id',
  'retry-after',
  'ratelimit-limit',
  'ratelimit-remaining',
  'ratelimit-reset',
] as const;

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

function resolveBackendOrigin(): string | null {
  if (process.env.BACKEND_URL) {
    return process.env.BACKEND_URL;
  }
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    return null;
  }
  return process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:4000';
}

async function proxyToBackend(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const backendOrigin = resolveBackendOrigin();
  if (!backendOrigin) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'BACKEND_URL service binding is not available in this runtime.',
        },
      },
      { status: 500 }
    );
  }

  const { path } = await context.params;
  if (!path || path.length === 0 || path.some((seg) => seg === '.' || seg === '..')) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid API route path.',
        },
      },
      { status: 400 }
    );
  }

  const base = backendOrigin.endsWith('/') ? backendOrigin : `${backendOrigin}/`;
  const relativePath = `api/v1/${path.map((seg) => encodeURIComponent(seg)).join('/')}${
    request.nextUrl.search
  }`;
  const targetUrl = new URL(relativePath, base);

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
      cache: 'no-store',
    });

    const responseHeaders = new Headers();
    for (const name of FORWARDED_RESPONSE_HEADERS) {
      const val = upstream.headers.get(name);
      if (val) responseHeaders.set(name, val);
    }

    return new NextResponse(
      NULL_BODY_STATUSES.has(upstream.status) ? null : upstream.body,
      {
        status: upstream.status,
        headers: responseHeaders,
      }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Unable to reach internal backend service.',
        },
      },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}

export async function OPTIONS(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToBackend(request, context);
}
