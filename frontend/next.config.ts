import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

function loadRootPublicEnv(phase: string): Record<string, string> {
  const rootEnvPath = path.resolve(__dirname, '../.env');
  const parsed = fs.existsSync(rootEnvPath)
    ? dotenv.parse(fs.readFileSync(rootEnvPath, 'utf8'))
    : {};

  // Strictly forward ONLY public NEXT_PUBLIC_* keys (never server secrets)
  const rawApiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    parsed.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    parsed.NEXT_PUBLIC_API_BASE_URL ||
    '';

  const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
  const isLocalhostUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawApiUrl);

  // Under Vercel Services (`vercel dev` or cloud builds), route browser calls via same-origin `/api/v1`
  // unless an explicit non-localhost API origin was provided.
  const apiUrl =
    isVercel && (!rawApiUrl || isLocalhostUrl)
      ? '/api/v1'
      : rawApiUrl || (phase === PHASE_DEVELOPMENT_SERVER ? 'http://localhost:4000/api/v1' : '/api/v1');

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    parsed.NEXT_PUBLIC_SUPABASE_URL ||
    '';

  const rawSupabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  let supabaseAnonKey = rawSupabaseAnonKey;
  if (rawSupabaseAnonKey.startsWith('sb_secret_')) {
    console.error(
      '[QueueLess Security] Refusing to expose a Supabase secret key (sb_secret_...) via NEXT_PUBLIC_SUPABASE_ANON_KEY. Replace it with your Publishable (sb_publishable_...) or anon JWT key in root .env / Vercel env.'
    );
    supabaseAnonKey = '__INVALID_SECRET_KEY_IN_PUBLIC_ENV__';
  }

  const rawSiteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    parsed.NEXT_PUBLIC_SITE_URL ||
    '';
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    '';
  const isLocalSiteUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawSiteUrl);
  const siteUrl =
    isVercel && (!rawSiteUrl || isLocalSiteUrl)
      ? vercelHost
        ? `https://${vercelHost}`
        : ''
      : rawSiteUrl;

  return {
    NEXT_PUBLIC_API_URL: apiUrl,
    NEXT_PUBLIC_API_BASE_URL: apiUrl,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey,
    ...(siteUrl ? { NEXT_PUBLIC_SITE_URL: siteUrl.replace(/\/+$/, '') } : {}),
  };
}

export default function nextConfig(phase: string): NextConfig {
  return {
    // Isolate dev artifacts from production builds so `next build` never corrupts a running `next dev` server.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    env: loadRootPublicEnv(phase),
  };
}
