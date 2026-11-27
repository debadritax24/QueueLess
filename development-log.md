# Development Log — QueueLess

This log tracks engineering progress, architectural trade-offs, challenges, and technical decisions throughout the QueueLess project lifecycle.

---

## Entry 1 — 2026-11-27: Problem Analysis, Architecture & Specification Phase

### Activities Completed
- Analyzed problem statement, user personas (`customer`, `provider`, `admin`), core functional requirements, and 10 mandatory business rules.
- Defined monorepo layout targeting independent deployments:
  - `/frontend` -> Next.js App Router + Tailwind CSS + shadcn/ui (Vercel)
  - `/backend` -> Node.js + Express.js + TypeScript REST API (Render)
  - `/supabase` -> PostgreSQL migrations, RLS policies, and atomic RPCs (Supabase Cloud)
- Authored all 10 foundational project documents prior to application coding:
  - `README.md`, `problem-statement.md`, `requirements.md`, `architecture.md`, `database-design.md`, `api-documentation.md`, `user-flows.md`, `security.md`, `testing.md`, and `development-log.md`.

### Key Technical Decisions & Rationale

1. **PostgreSQL `btree_gist` Exclusion Constraint + Atomic RPCs for Zero Double-Bookings**
   - *Challenge:* Application-level "check-then-insert" queries (`SELECT` if slot free, then `INSERT`) suffer from TOCTOU (Time-of-Check to Time-of-Use) race conditions when two customers click the same slot within milliseconds.
   - *Decision:* Enforce a partial `EXCLUDE USING gist (provider_id WITH =, tstzrange(start_at, blocked_until, '[)') WITH &&) WHERE (status IN ('pending', 'confirmed', 'in_progress'))` directly in PostgreSQL, combined with `create_appointment_atomic` and `reschedule_appointment_atomic` PL/pgSQL functions locking the provider row (`FOR UPDATE`).
   - *Benefit:* Concurrency safety is guaranteed by the database engine, back-to-back slots work cleanly via `'[)'` half-open intervals, and cancelled/rejected appointments release slots automatically without needing complex cleanup jobs.

2. **Hybrid Express REST API + Supabase Auth Architecture**
   - *Challenge:* Calling Supabase directly from the Next.js browser client works for simple CRUD, but spreads complex business rules (slot generation, state machines, rescheduling atomicity, admin moderation) across client code or fragmented edge code.
   - *Decision:* Keep Next.js focused on responsive UI and Supabase Auth session handling (`NEXT_PUBLIC_SUPABASE_ANON_KEY`), while routing all business operations through a dedicated Express.js REST API (`/api/v1`) deployed on Render.
   - *Security Benefit:* `SUPABASE_SERVICE_ROLE_KEY` stays strictly on the backend, and Express verifies both the Supabase JWT and the live `public.profiles` row (`role`, `is_active`) on every protected call alongside PostgreSQL RLS as defense-in-depth.

3. **Weekly Availability + Date Exceptions Model**
   - *Challenge:* Small clinics, salons, and tutors follow recurring weekly hours most days, yet frequently close for holidays or adjust hours on specific dates.
   - *Decision:* Separate `provider_availability` (weekly recurring shifts by `day_of_week`) from `provider_availability_exceptions` (per-date overrides with `is_closed` or custom `start_time`/`end_time`).
   - *Benefit:* Avoids generating thousands of pre-populated slot rows in the database while computing real-time slots accurately on demand.

4. **Snapshotting Price & Duration on Appointments**
   - *Challenge:* If a provider updates a service's price or duration later, historical and upcoming booked appointments must not retroactively mutate.
   - *Decision:* Store `price_cents_snapshot` and `duration_minutes_snapshot` on `appointments` at booking creation time, and prevent hard deletion of services referenced by past bookings (`ON DELETE RESTRICT` + `is_active` soft deactivation).

5. **Tamper-Proof Role Assignment on Signup**
   - *Challenge:* Relying on client signup forms to pass `role: 'admin'` in Supabase Auth metadata creates a privilege escalation vector.
   - *Decision:* The database trigger creating `public.profiles` only allows `'customer'` or `'provider'` during self-registration and forces everything else to `'customer'`. Admin accounts can only be elevated directly via database privileges.

### Next Planned Milestones
- **Milestone 2:** Review documentation & architecture specifications with stakeholder.
- **Milestone 3:** Implement `supabase/migrations/` (tables, indexes, triggers, GIST constraints, RLS policies, atomic RPCs, and seed SQL) + `.env.example` templates.
- **Milestone 4:** Implement `backend/` Express + TypeScript REST API, middleware, slot engine, and Vitest + Supertest integration suite.
- **Milestone 5:** Implement `frontend/` Next.js + Tailwind + shadcn/ui application (Public Marketplace, Customer Dashboard, Provider Dashboard, Admin Dashboard).
- **Milestone 6:** Run full test suite (including concurrency & edge-case tests), document test evidence in `testing.md`, and deploy to Vercel & Render.

---

## Entry 2 — 2026-11-27: Full-Stack Implementation (`/supabase`, `/backend`, `/frontend`)

### Activities Completed
- **Database & Security (`/supabase`):**
  - Authored `001_initial_schema.sql` (extensions `pgcrypto` + `btree_gist`, 6 custom enums, 8 normalized tables, `excl_appointments_no_provider_overlap` partial exclusion constraint, indexes, `handle_new_user` signup role guard, and privilege escalation triggers).
  - Authored `002_rls_policies.sql` (RLS enabled across all 8 tables, `is_admin()` and `my_provider_id()` helpers, immutable `appointment_status_history` enforcement).
  - Authored `003_atomic_rpcs.sql` (`assert_slot_within_provider_availability`, `create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`).
- **Backend REST API (`/backend`):**
  - Built modular Express + TypeScript `/api/v1` API with Zod validation (`validateBody`, `validateQuery`, `validateParams`), Helmet, CORS allowlist, rate limiting, request ID logging, and uniform error mapping (`mapDatabaseError`).
  - Implemented `DataStore` abstraction with both `SupabaseDataStore` (production/dev) and `InMemoryDataStore` (deterministic isolated test store).
  - Implemented Luxon timezone-aware slot computation (`src/utils/slots.ts`) and state transition validator (`src/utils/stateMachine.ts`).
  - Added `src/scripts/seed.ts` for one-command Supabase demo user & catalog seeding.
  - Verified with `tsc --noEmit`, `tsc` build, and `11/11` passing Vitest + Supertest tests (including 10-way concurrent booking race test).
- **Frontend Web App (`/frontend`):**
  - Built Next.js 15 App Router + TypeScript + Tailwind CSS + Radix-backed UI primitives (`src/components/ui/*`).
  - Implemented Supabase SSR session middleware (`src/middleware.ts`), `AuthProvider`, `RoleGuard`, `Navbar`, and interactive `AppointmentCalendar`.
  - Built Public Marketplace (`/`, `/explore`, `/providers/[slug]`), Auth pages (`/login`, `/register`), Customer Portal (`/dashboard/appointments`, `/dashboard/profile`), Provider Studio (`/provider`, `/provider/services`, `/provider/availability`, `/provider/appointments`, `/provider/settings`), and Admin Console (`/admin`, `/admin/providers`, `/admin/users`, `/admin/appointments`, `/admin/reports`).
  - Verified with `tsc --noEmit` and `next build` (`20/20` pages + middleware compiled cleanly).

### Challenges Solved
1. **Zod `validateQuery` Type Inference with `.default()` / `.transform()`:** Updated middleware generic signature to `ZodType<T, ZodTypeDef, unknown>` so transformed query schemas compile cleanly under strict TypeScript.
2. **Unconfigured Supabase Build Safety:** Made browser client and Next.js middleware degrade gracefully when `.env.local` still contains template values so builds and static exploration work prior to credential wiring.
