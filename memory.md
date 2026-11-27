# Project Memory — QueueLess

> Persistent session memory tracking user decisions, architectural invariants, current progress, and next steps. **Updated at the end of every development session.**

---

## 1. User Preferences & Locked Decisions

- **Workflow Approach:** Documentation and architecture first, followed by full-stack monorepo implementation (`2026-11-27`).
- **Repository Layout (Monorepo):**
  - Root (`/`): 10 required assignment `.md` files + `memory.md` + `.gitignore` (plus original `problemstatement.md`).
  - `/frontend`: Next.js 15 (App Router), TypeScript, Tailwind CSS, Radix-backed shadcn/ui components — target deployment on **Vercel**.
  - `/backend`: Node.js + Express.js + TypeScript REST API (`/api/v1`) — target deployment on **Render**.
  - `/supabase`: SQL migrations (`001_initial_schema.sql`, `002_rls_policies.sql`, `003_atomic_rpcs.sql`), `seed.sql`, and setup `README.md`.
- **Supabase Configuration:** Complete SQL migrations, RLS policies, atomic RPCs, and `.env.example` templates are generated; user supplies real Supabase URL & keys in `.env` / `.env.local`.
- **Session Hygiene:** Keep `memory.md` updated after every session with progress, decisions, and next steps.

---

## 2. Environment & Workspace Snapshot

- **Workspace Path:** `/home/debdritax24/Documents/QueueLess`
- **Git Branch / Remote:** `main` -> `https://github.com/debadritax24/QueueLess.git`
- **Local Tooling Detected:** Node `v26.13.1`, npm `11.20.0`, git `2.56.0`, `gh` CLI available.

---

## 3. Canonical Architecture & Schema Contracts

- **Roles:** `customer`, `provider`, `admin` (`user_role` enum in `public.profiles`). Public signup only permits `customer` or `provider`; `handle_new_user()` trigger blocks self-assigned `admin`.
- **Database Tables (8):**
  1. `profiles`
  2. `service_providers` (`approval_status`: `pending | approved | rejected | suspended`, `auto_confirm_bookings` default `false`)
  3. `services` (`duration_minutes`, `buffer_minutes`, `price_cents`, `is_active`)
  4. `provider_availability` (weekly recurring shifts by `day_of_week` 0–6; trigger rejects overlapping active shifts)
  5. `provider_availability_exceptions` (per-date closures or custom hours)
  6. `appointments` (`blocked_until = end_at + buffer`, price/duration snapshots, partial GIST exclusion constraint `excl_appointments_no_provider_overlap` on `(provider_id, tstzrange(start_at, blocked_until, '[)')) WHERE (status IN ('pending', 'confirmed', 'in_progress'))`)
  7. `appointment_status_history` (immutable audit trail with `metadata jsonb`)
  8. `activity_reports` (customer/provider reports moderated by admin)
- **Atomic RPCs:** `create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`
- **API Base Prefix:** `/api/v1` (standard `{ success, data, meta }` / `{ success: false, error: { code, message, details, requestId } }` envelopes).
- **Security Invariant:** `SUPABASE_SERVICE_ROLE_KEY` stays strictly in `backend/.env` (never in `frontend/`). Express verifies Supabase JWT via `auth.getUser(token)` and checks live `profiles.role` and `profiles.is_active` on every protected request, paired with PostgreSQL RLS.

---

## 4. Current Project State

| Component | Status | Verification |
|---|---|---|
| Documentation (10 required `.md` files + `memory.md`) | **Complete** | Updated through Session 2 |
| `/supabase` SQL migrations (`001`–`003`) & `seed.sql` | **Complete** | Ready to execute in Supabase SQL Editor |
| `/backend` Express TypeScript API & tests | **Complete** | `tsc --noEmit`, `tsc` build, and `11/11` Vitest tests passed |
| `/frontend` Next.js 15 + Tailwind + shadcn/ui app | **Complete** | `tsc --noEmit`, ESLint, and `next build` (`20/20` pages) passed |
| Live Supabase `.env` wiring & deployment | **Pending User Action** | User to add Supabase keys and run migrations/seed |

---

## 5. Session Log

### Session 1 — 2026-11-27
- Analyzed problem statement and clarified execution workflow, Supabase setup, and monorepo structure.
- Authored all 10 required specification/architecture docs and initialized `memory.md`.

### Session 2 — 2026-11-27
- **Completed:**
  - Created `.gitignore` and `/supabase` SQL migrations (`001_initial_schema.sql`, `002_rls_policies.sql`, `003_atomic_rpcs.sql`, `seed.sql`, `supabase/README.md`).
  - Built `/backend` Express + TypeScript REST API (`app.ts`, `server.ts`, `auth`, `public`, `appointments`, `provider`, `reports`, `admin`, `health` routes; `SupabaseDataStore` + `InMemoryDataStore`; Luxon slot engine; appointment state machine; `src/scripts/seed.ts`; `.env.example`).
  - Built `/frontend` Next.js App Router + Tailwind CSS + Radix shadcn/ui app (Auth pages, Public Marketplace & Booking Calendar, Customer Portal, Provider Studio, Admin Console, `.env.example`).
  - Verified backend (`npm run typecheck && npm run build && npm test`: `11/11` tests passed) and frontend (`npm run typecheck && npm run build`: `20/20` pages built & linted cleanly).
  - Updated `testing.md`, `development-log.md`, and `memory.md`.
- **Next Up (User / Session 3):**
  1. Create Supabase project and run `supabase/migrations/001`–`003` in the Supabase SQL Editor.
  2. Copy `backend/.env.example` -> `backend/.env` and `frontend/.env.example` -> `frontend/.env.local` with real Supabase credentials.
  3. Run `cd backend && npm run seed` to create demo Admin, Customer, and Provider accounts + catalog.
  4. Start `backend` (`npm run dev` on `:4000`) and `frontend` (`npm run dev` on `:3000`) for end-to-end testing, then commit/push to GitHub and deploy to Vercel + Render.
