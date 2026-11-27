import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import type { NextConfig } from 'next';

function loadRootPublicEnv(): Record<string, string> {
  const rootEnvPath = path.resolve(__dirname, '../.env');
  const parsed = fs.existsSync(rootEnvPath)
    ? dotenv.parse(fs.readFileSync(rootEnvPath, 'utf8'))
    : {};

  // Strictly forward ONLY public NEXT_PUBLIC_* keys (never server secrets)
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    parsed.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    parsed.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:4000/api/v1';

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    parsed.NEXT_PUBLIC_SUPABASE_URL ||
    '';

  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  return {
    NEXT_PUBLIC_API_URL: apiUrl,
    NEXT_PUBLIC_API_BASE_URL: apiUrl,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey,
  };
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: loadRootPublicEnv(),
};

export default nextConfig;
