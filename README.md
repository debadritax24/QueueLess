# QueueLess — The Smart Appointment Booking Platform

QueueLess is a full-stack, multi-role appointment scheduling and service discovery platform built for local service businesses (clinics, salons, tutors, repair centers, and consultants). It eliminates manual phone/spreadsheet scheduling, prevents double bookings at the database level using PostgreSQL `btree_gist` exclusion constraints, enforces defense-in-depth RBAC, and provides dedicated portals for customers, service providers, and platform administrators.

---

## Key Capabilities

- **Authentication & Account Lifecycle:** Username or email sign-in, self-registration with email verification, magic-link authentication, password recovery (`/auth/callback` & `/reset-password`), and role-based portal routing.
- **Customers:** Discover approved service providers, search and filter services, inspect real-time available time slots (timezone-aware, `Asia/Kolkata` default), book appointments, track status updates, reschedule, cancel (releasing slots atomically), manage profile settings, and report abusive activity.
- **Service Providers:** Configure business profile and onboarding approval workflow, manage services with custom durations and buffer times, set weekly working hours and date-specific exceptions, approve/reject bookings, and manage appointment lifecycle (`confirmed` -> `in_progress` -> `completed` / `no_show`).
- **Administrators:** Protected `/admin` portal (hidden from public navigation and enforced in Next.js middleware + Express RBAC + PostgreSQL RLS) to approve/suspend providers, manage user status, intervene on appointments, and resolve activity reports.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router, Node.js Middleware), React 19, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Node.js, Express.js, TypeScript, Zod, Luxon |
| Database & Auth | Supabase Cloud (PostgreSQL, Supabase Auth, `@supabase/ssr`, Row Level Security) |
| API Communication | Same-origin `/api/v1/[...path]` proxy -> internal Express service via `BACKEND_URL` |
| Testing & Quality | Vitest, Supertest, ESLint, TypeScript `tsc --noEmit` |
| Deployment | Vercel Multi-Service Project (`frontend` public + `backend` internal-only), Supabase Cloud |

---

## Repository Structure

```text
QueueLess/
├── README.md                   # Project overview, local setup & deployment guide
├── vercel.json                 # Vercel Services config (public frontend + internal backend)
├── .env.example                # Unified root environment template
├── docs/                       # Architecture, DB design, API spec, security & testing docs
├── frontend/                   # Next.js 15 App Router UI + /api/v1 proxy + Node.js middleware
├── backend/                    # Express.js TypeScript REST API (internal service) + Vitest suite
└── supabase/                   # SQL migrations (001–007), combined_schema.sql, RLS & seed helpers
```

---

## Architecture & Security Highlights

1. **Zero Double-Booking Guarantee:** Reservations run inside atomic PostgreSQL RPCs (`create_appointment_atomic`, `reschedule_appointment_atomic`) backed by a `btree_gist` exclusion constraint on `(provider_id, tstzrange(start_at, blocked_until, '[)'))` for active booking statuses (`pending`, `confirmed`, `in_progress`).
2. **Internal-Only Backend Service on Vercel:** `vercel.json` exposes only `frontend` publicly (`/(.*)`) and keeps `backend` internal. Server-side requests to `/api/v1/[...path]` proxy to `backend` using Vercel's injected `BACKEND_URL` service binding.
3. **Defense-in-Depth Auth & RBAC:**
   - Next.js Node.js middleware (`frontend/src/middleware.ts`) protects `/dashboard/*`, `/provider/*`, and `/admin/*`, verifying `role === 'admin'` and `is_active` server-side before rendering `/admin/*`.
   - Express `authenticate` and `requireRole` middleware verify Supabase JWTs and live PostgreSQL profile state on every protected API call.
   - `SUPABASE_SERVICE_ROLE_KEY` stays strictly server-side; `next.config.ts`, `middleware.ts`, and `client.ts` actively refuse to expose `sb_secret_` keys in `NEXT_PUBLIC_*`.

---

## Prerequisites

- **Node.js** `>= 20.x` (tested on Node `v26.13.1` / npm `11.20.0`)
- **Supabase** project (Project URL, Publishable/Anon key, Secret/`service_role` key, and PostgreSQL connection URI)
- **Vercel CLI** (optional, for running both services together via `vercel dev`)

---

## Environment Configuration

QueueLess uses a **single unified root `.env` file** copied from [`.env.example`](./.env.example) (never committed to Git):

```env
# Backend (Express.js API — NEVER exposed to browser)
PORT=4000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:3000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-secret-or-service-role-key

# Frontend (Public NEXT_PUBLIC_* keys only)
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key

# Database URI for migrations (URL-encode special characters in password)
DATABASE_URL=postgresql://postgres:YOUR_DB_PASSWORD@db.your-project-ref.supabase.co:5432/postgres
```

> [!IMPORTANT]
> `SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` must be the project base URL (`https://<project-ref>.supabase.co`), **without** `/rest/v1/`.

---

## Local Setup & Commands

### 1. Install Dependencies
```bash
cp .env.example .env
npm install
```

### 2. Push Supabase Database Migrations (`001`–`007`)
```bash
npm run db:push
```
This applies [migrations `001`–`007`](./supabase/README.md) (`initial_schema`, `rls_policies`, `atomic_rpcs`, `india_defaults`, `username_support`, `security_hardening`, `schema_grants`) and verifies all 8 tables and 3 atomic RPCs.

### 3. Run Locally
```bash
npm run dev            # Runs Express (:4000) and Next.js (:3000) concurrently
```
Or test Vercel Services locally with automatic `BACKEND_URL` binding:
```bash
vercel dev
```

### 4. Verify Typecheck, Lint, Tests & Production Build
```bash
npm run typecheck      # Runs tsc --noEmit in both backend and frontend
npm run lint           # Runs Next.js ESLint check
npm test               # Runs backend Vitest unit + API integration suite
npm run build          # Builds backend TypeScript + frontend Next.js production bundle
```

---

## Vercel & Supabase Production Checklist

1. **Vercel Environment Variables (`Production` & `Preview`):**
   - Set `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_ORIGIN`, `NEXT_PUBLIC_SITE_URL`, and `NEXT_PUBLIC_API_URL=/api/v1`.
   - Do **not** set `NODE_ENV=development` in Vercel Production.
   - Keep **Enable access to System Environment Variables** checked so `VERCEL_PROJECT_PRODUCTION_URL` and `BACKEND_URL` resolve automatically.
2. **Supabase Dashboard → Authentication → URL Configuration:**
   - **Site URL:** `https://<your-vercel-domain>`
   - **Redirect URLs:**
     - `https://<your-vercel-domain>/auth/callback`
     - `https://*.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback` *(for local development)*
3. **Promoting an Admin User:**
   See [supabase/README.md](./supabase/README.md#creating-an-administrator-account) for promoting a registered user via SQL (`admin` cannot be self-assigned during public registration).

---

## Documentation Index

- [Problem Statement](./docs/problem-statement.md)
- [Requirements](./docs/requirements.md)
- [System Architecture](./docs/architecture.md)
- [Database Design](./docs/database-design.md)
- [API Documentation](./docs/api-documentation.md)
- [User Flows](./docs/user-flows.md)
- [Security Architecture](./docs/security.md)
- [Testing Plan](./docs/testing.md)
- [Development Log](./docs/development-log.md)
- [Project Memory](./docs/memory.md)
