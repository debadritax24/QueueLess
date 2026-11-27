# QueueLess — Smart Appointment Booking Platform

QueueLess is a full-stack multi-role appointment scheduling and service discovery platform designed for small service-based businesses (clinics, salons, tutors, repair centers, and consultants). It eliminates manual spreadsheet/phone scheduling, prevents double bookings at the database level, enforces role-based access control, and gives customers, service providers, and platform administrators dedicated real-time dashboards.

---

## Key Capabilities

- **Customers:** Discover approved service providers, search and filter services, inspect real-time available time slots (timezone-aware and conflict-free), book appointments, track live status changes, reschedule, cancel (releasing slots automatically), and report abusive activity.
- **Service Providers:** Manage business profile and onboarding approval status, create/update/deactivate services with custom durations and buffers, configure weekly working schedules and date-specific exceptions/holidays, accept or reject incoming bookings, manage appointment lifecycle (`confirmed` -> `in_progress` -> `completed` / `no_show`), and review appointment history & metrics.
- **Administrators:** Monitor platform-wide health and bookings, approve/reject/suspend service providers, manage customer account status, intervene on disputed appointments, and investigate/resolve user-submitted activity reports.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Node.js, Express.js, TypeScript, Zod |
| Database & Auth | Supabase (PostgreSQL, Supabase Auth, Supabase JS, Row Level Security) |
| API Communication | REST JSON API (`/api/v1`) |
| Testing | Vitest, Supertest, Playwright (planned in implementation phase) |
| Deployment | Vercel (Frontend), Render (Backend), Supabase Cloud (DB & Auth) |

---

## Repository Structure

```text
QueueLess/
├── README.md                   # Project overview & setup instructions
├── problem-statement.md        # Problem definition, objectives, and scope
├── requirements.md             # Functional & non-functional requirements
├── architecture.md             # System architecture, workflows & Mermaid diagrams
├── database-design.md          # PostgreSQL schema, constraints, indexes & ERD
├── api-documentation.md        # REST API specification, schemas & error codes
├── user-flows.md               # Customer, provider, and admin workflows
├── security.md                 # AuthN, AuthZ, RLS policies & data protection
├── testing.md                  # Test strategy, test cases & edge-case matrix
├── development-log.md          # Chronological engineering log & decisions
├── frontend/                   # Next.js + Tailwind CSS + shadcn/ui (Vercel)
├── backend/                    # Node.js + Express.js + TypeScript API (Render)
└── supabase/                   # SQL migrations, RPC functions, RLS & seed scripts
```

> **Current Phase:** Architecture & Specification Design Complete. Implementation scaffolding (`/supabase`, `/backend`, `/frontend`) follows documentation review.

---

## Architecture Highlights

1. **Zero Double-Booking Guarantee:** Slot reservations run inside atomic PostgreSQL RPC transactions (`create_appointment_atomic`, `reschedule_appointment_atomic`) backed by a PostgreSQL `btree_gist` exclusion constraint on `(provider_id, tstzrange(start_at, blocked_until, '[)'))` for active booking statuses (`pending`, `confirmed`, `in_progress`).
2. **Automatic Slot Release:** Transitioning an appointment to `cancelled` or `rejected` automatically excludes it from the partial exclusion index, immediately freeing the slot for other customers.
3. **Defense-in-Depth Security:** Every protected Express route verifies the Supabase JWT server-side, loads the live profile/role from PostgreSQL, enforces RBAC and ownership checks, and coordinates with Supabase Row Level Security (RLS). Secret keys (`SUPABASE_SERVICE_ROLE_KEY`) never leave the backend.

---

## Prerequisites

- **Node.js** `>= 20.x` (tested with Node `v26.13.1` / npm `11.20.0`)
- **Git**
- A **Supabase** project (URL, `anon` public key, and `service_role` secret key)

---

## Environment Configuration

QueueLess uses a **single unified root `.env` file** (copied from `.env.example`, never committed to Git). `frontend/next.config.ts` forwards only `NEXT_PUBLIC_*` variables to the client bundle—`SUPABASE_SERVICE_ROLE_KEY` stays strictly server-side in `backend`.

### Root `.env`

```env
PORT=4000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:3000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

---

## Setup & Execution Instructions

### 1. Database Setup (Supabase)
1. Create a new Supabase project.
2. Run the SQL migration files in `supabase/migrations/` in chronological order via the Supabase SQL Editor (or Supabase CLI):
   - Extensions (`pgcrypto`, `btree_gist`) and custom enums
   - Core tables (`profiles`, `service_providers`, `services`, `provider_availability`, `provider_availability_exceptions`, `appointments`, `appointment_status_history`, `activity_reports`)
   - Indexes, triggers, and exclusion constraints
   - Atomic transactional RPC functions
   - Row Level Security (RLS) policies
3. Optionally run `npm run seed` after filling `.env` to create demo users and sample providers.

### 2. Install & Run Locally (Single Root `node_modules`)

Dependencies are managed via **npm workspaces** (`frontend` and `backend` share a single root `node_modules/`):

```bash
cp .env.example .env   # Fill in your Supabase credentials
npm install            # Installs dependencies once at repo root
npm run dev            # Starts Express (:4000) and Next.js (:3000) together
```

Or run each workspace individually:
```bash
npm run dev:backend
npm run dev:frontend
```

### 3. Running Checks & Tests
```bash
npm test       # Runs backend Vitest unit + API integration suite
npm run lint   # Runs Next.js ESLint check
npm run build  # Builds both backend and frontend
```

---

## Deployment Overview

| Service | Platform | Root Directory | Build Command | Start Command |
|---|---|---|---|---|
| Frontend | Vercel | `frontend` | `npm run build` | Managed by Next.js / Vercel |
| Backend | Render | `backend` | `npm install && npm run build` | `npm start` |
| Database / Auth | Supabase | `supabase` | SQL Migrations | Managed PostgreSQL |

---

## Documentation Index

- [Problem Statement](file:///home/debdritax24/Documents/QueueLess/problem-statement.md)
- [Requirements](file:///home/debdritax24/Documents/QueueLess/requirements.md)
- [System Architecture](file:///home/debdritax24/Documents/QueueLess/architecture.md)
- [Database Design](file:///home/debdritax24/Documents/QueueLess/database-design.md)
- [API Documentation](file:///home/debdritax24/Documents/QueueLess/api-documentation.md)
- [User Flows](file:///home/debdritax24/Documents/QueueLess/user-flows.md)
- [Security Architecture](file:///home/debdritax24/Documents/QueueLess/security.md)
- [Testing Plan](file:///home/debdritax24/Documents/QueueLess/testing.md)
- [Development Log](file:///home/debdritax24/Documents/QueueLess/development-log.md)
