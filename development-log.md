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
