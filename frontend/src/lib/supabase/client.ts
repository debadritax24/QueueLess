'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      !url.includes('your-project-ref') &&
      !anonKey.includes('your-supabase')
  );
}

export function getSupabaseConfigIssue(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

  if (!url || !anonKey || url.includes('your-project-ref') || anonKey.includes('your-supabase')) {
    return 'Supabase URL and anon key are not configured in the root .env file yet.';
  }

  if (anonKey.startsWith('sbsb_')) {
    return 'NEXT_PUBLIC_SUPABASE_ANON_KEY in root .env starts with "sbsb_" (double "sb" prefix). Replace it with your valid "sb_publishable_..." or JWT anon key and restart the dev server.';
  }

  return null;
}

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!browserClient) {
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return browserClient;
}
