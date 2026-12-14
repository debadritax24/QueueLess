# Supabase Database Setup — QueueLess

This directory contains the PostgreSQL schema, Row Level Security (RLS) policies, atomic PL/pgSQL RPC functions, and sample SQL helpers for **QueueLess**.

## Migration Order

**Fastest Option (Single Script):** Paste `combined_schema.sql` into the Supabase Dashboard **SQL Editor** and run it once.

**Or run step-by-step** in exact numerical order (or via `npm run db:push` / `psql "$DATABASE_URL" -f ...` / Supabase CLI `supabase db push`):

1. `migrations/001_initial_schema.sql` — Extensions (`pgcrypto`, `btree_gist`), custom enums, 8 tables, constraints, indexes, triggers, and GIST slot exclusion constraint.
2. `migrations/002_rls_policies.sql` — Enables RLS on all tables, defines `is_admin()` and `my_provider_id()` helpers, and applies least-privilege policies + immutable audit trail protection.
3. `migrations/003_atomic_rpcs.sql` — Transactional RPC functions (`create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`).
4. `migrations/004_india_defaults.sql` — Sets default timezone (`Asia/Kolkata`) and currency (`INR`).
5. `migrations/005_username_support.sql` — Adds unique case-insensitive `username` support on `public.profiles` and updates `handle_new_user()`.
6. `migrations/006_security_hardening.sql` — Revokes direct `anon`/`authenticated` `EXECUTE` privileges on `SECURITY DEFINER` RPCs so only `service_role` (Express backend) can execute them.
7. `migrations/007_schema_grants.sql` — Grants explicit `public` schema, table, and sequence privileges for `service_role`, `authenticated`, and public catalog `SELECT` for `anon` (still governed by RLS).
8. `migrations/008_security_and_bug_fixes.sql` — Prevents provider self-approval on `INSERT`, blocks `profiles.email`/`created_at` edits, filters suspended owners on public RLS reads, hardens `handle_new_user()`, adds atomic `replace_provider_availability_atomic`, and enforces least-privilege table/column grants.

## Creating an Administrator Account

Public registration intentionally blocks self-assignment of the `admin` role (`handle_new_user()` forces `'customer'` or `'provider'`).

To promote an existing user to administrator:
1. Sign up normally in the app (or create the user in **Supabase Dashboard -> Authentication -> Users**).
2. Run this in the **Supabase SQL Editor**:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'admin@yourdomain.com';
   ```

## Sample Catalog Seed (`seed.sql` / `npm run seed`)

After creating users in Supabase Auth (or configuring `SEED_*` environment variables for `backend/src/scripts/seed.ts`), run `npm run seed` or adapt `seed.sql` to populate sample providers, services, and weekly working hours.
