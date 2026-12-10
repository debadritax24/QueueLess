# Supabase Database Setup — QueueLess

This directory contains the PostgreSQL schema, Row Level Security (RLS) policies, atomic PL/pgSQL RPC functions, and sample seed data for **QueueLess**.

## Migration Order

**Fastest Option (Single Script):** Paste `combined_schema.sql` into the Supabase Dashboard **SQL Editor** and run it once.

**Or run step-by-step** in exact numerical order (or via `psql "$DATABASE_URL" -f ...` / Supabase CLI `supabase db push`):

1. `migrations/001_initial_schema.sql` — Extensions (`pgcrypto`, `btree_gist`), custom enums, 8 tables, constraints, indexes, triggers, and GIST slot exclusion constraint.
2. `migrations/002_rls_policies.sql` — Enables RLS on all tables, defines `is_admin()` and `my_provider_id()` helpers, and applies least-privilege policies + immutable audit trail protection.
3. `migrations/003_atomic_rpcs.sql` — Transactional RPC functions (`create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`).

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

## Sample Seed Data (`seed.sql`)

After creating demo users in Supabase Auth (or replacing the sample UUIDs in `seed.sql` with your auth user IDs), run `seed.sql` to populate approved providers, services, weekly working hours, and sample appointments.
