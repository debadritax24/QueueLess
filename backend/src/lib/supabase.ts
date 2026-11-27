import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppEnv } from '../config/env';

export function createSupabaseClients(env: AppEnv): {
  supabaseAdmin: SupabaseClient | null;
  createUserClient: (token: string) => SupabaseClient | null;
} {
  if (
    !env.SUPABASE_URL ||
    env.SUPABASE_URL.includes('your-project-ref') ||
    !env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_SERVICE_ROLE_KEY === 'your-supabase-service-role-key' ||
    !env.SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY === 'your-supabase-anon-key'
  ) {
    return {
      supabaseAdmin: null,
      createUserClient: () => null,
    };
  }

  const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const createUserClient = (token: string): SupabaseClient =>
    createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

  return { supabaseAdmin, createUserClient };
}
