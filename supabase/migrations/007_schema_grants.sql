-- ============================================================================
-- QueueLess Migration 007: Explicit Schema, Table & Sequence Grants
-- Ensures Supabase PostgREST roles (anon, authenticated, service_role) have
-- the required table/sequence privileges even when migrations are applied via
-- a direct postgres connection rather than the Supabase SQL Editor.
-- Row-Level Security (RLS) policies in 002_rls_policies.sql continue to
-- enforce row-level access for anon and authenticated roles.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

GRANT SELECT ON
  public.service_providers,
  public.services,
  public.provider_availability,
  public.provider_availability_exceptions
TO anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;
