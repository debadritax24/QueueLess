import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

const rootEnvPath = path.resolve(__dirname, '../../../.env');
const localEnvPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}
if (localEnvPath !== rootEnvPath && fs.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
}

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().catch(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).catch('production'),
  FRONTEND_ORIGIN: z.string().default('http://localhost:3000'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

function normalizeOptionalEnvUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function normalizeOptionalString(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadEnv(): AppEnv {
  const normalizedInput = {
    PORT: normalizeOptionalString(process.env.PORT),
    NODE_ENV: normalizeOptionalString(process.env.NODE_ENV),
    FRONTEND_ORIGIN: normalizeOptionalString(process.env.FRONTEND_ORIGIN),
    SUPABASE_URL: normalizeOptionalEnvUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
    SUPABASE_ANON_KEY: normalizeOptionalString(
      process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    SUPABASE_SERVICE_ROLE_KEY: normalizeOptionalString(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };

  const parsed = envSchema.safeParse(normalizedInput);
  const env: AppEnv = parsed.success
    ? parsed.data
    : {
        PORT: 4000,
        NODE_ENV: 'production',
        FRONTEND_ORIGIN: normalizedInput.FRONTEND_ORIGIN || 'http://localhost:3000',
        SUPABASE_URL: undefined,
        SUPABASE_ANON_KEY: normalizedInput.SUPABASE_ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: normalizedInput.SUPABASE_SERVICE_ROLE_KEY,
      };
  if (!parsed.success) {
    console.error(`[QueueLess API] Invalid backend environment configuration: ${parsed.error.message}`);
  }
  if (env.NODE_ENV !== 'test') {
    const isPlaceholder =
      !env.SUPABASE_URL ||
      env.SUPABASE_URL.includes('your-project-ref') ||
      !env.SUPABASE_ANON_KEY ||
      env.SUPABASE_ANON_KEY === 'your-supabase-anon-key' ||
      !env.SUPABASE_SERVICE_ROLE_KEY ||
      env.SUPABASE_SERVICE_ROLE_KEY === 'your-supabase-service-role-key';

    if (isPlaceholder) {
      console.warn(
        '[QueueLess API] Warning: Supabase credentials are not yet configured in root .env. Database calls will fail until valid keys are added.'
      );
    } else if (
      env.SUPABASE_ANON_KEY?.startsWith('sb_secret_') ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.startsWith('sb_secret_')
    ) {
      console.error(
        '[QueueLess Security] Error: SUPABASE_ANON_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY is set to a secret key (sb_secret_...). Replace it with your Supabase Publishable (sb_publishable_...) or anon JWT key immediately.'
      );
    } else if (
      env.SUPABASE_ANON_KEY?.startsWith('sbsb_') ||
      env.SUPABASE_SERVICE_ROLE_KEY?.startsWith('sbsb_')
    ) {
      console.warn(
        '[QueueLess API] Warning: Supabase keys in root .env start with "sbsb_" (double "sb" prefix). Replace SUPABASE_ANON_KEY with your "sb_publishable_..." / JWT anon key and SUPABASE_SERVICE_ROLE_KEY with your Supabase Secret / service_role key.'
      );
    } else if (env.SUPABASE_SERVICE_ROLE_KEY?.startsWith('sb_publishable_')) {
      console.warn(
        '[QueueLess API] Warning: SUPABASE_SERVICE_ROLE_KEY appears to be a publishable key. Replace it with your Supabase Secret / service_role key for admin & RLS-bypass operations.'
      );
    }
  }
  return env;
}
