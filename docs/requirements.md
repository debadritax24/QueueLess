# Software Requirements Specification — QueueLess

## 1. Functional Requirements

### FR-A: Authentication & User Management

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-A1 | Users shall register with email, password, full name, and selectable role (`customer` or `provider`). | High | Sign-up creates `auth.users` and `public.profiles` row; `admin` cannot be self-assigned. |
| FR-A2 | Users shall log in securely via Supabase Auth and maintain authenticated sessions across reloads. | High | Valid JWT issued; expired/invalid tokens rejected with `401`. |
| FR-A3 | Protected frontend routes and backend endpoints shall enforce role-based access (`customer`, `provider`, `admin`). | High | Cross-role access attempts return `403` and redirect cleanly in UI. |
| FR-A4 | Authenticated users shall view and update their own profile (`full_name`, `phone`, `timezone`, `avatar_url`). | Medium | Profile changes persist in `profiles` without modifying `role` or `is_active`. |
| FR-A5 | Users shall securely log out, clearing local session tokens and redirecting out of protected routes. | High | Subsequent protected API calls fail without a new login. |
| FR-A6 | Suspended users (`profiles.is_active = false`) shall be blocked from performing protected mutations or creating bookings. | High | API rejects suspended user JWTs with `403 ACCOUNT_SUSPENDED`. |

### FR-B: Customer Discovery & Booking

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-B1 | Customers (and anonymous visitors) shall browse approved service providers with search (`q`), category, and city filters. | High | Only providers with `approval_status = 'approved'` appear publicly. |
| FR-B2 | Customers shall search and filter active services by keyword, category, price range, and maximum duration. | High | Inactive services or services of unapproved providers are excluded. |
| FR-B3 | Customers shall view detailed provider profiles including business description, address, services list, and weekly hours. | High | Detail endpoint returns active services and public schedule summary. |
| FR-B4 | Customers shall query real-time available time slots for a chosen `(provider_id, service_id, date)`. | High | Returned slots exclude past times, closed days/exceptions, and existing occupied intervals (including buffers). |
| FR-B5 | Customers shall book an available slot with optional `customer_notes`. | High | Appointment created atomically in DB; status is `pending` (or `confirmed` if provider enabled auto-confirm). |
| FR-B6 | Customers shall view their upcoming and previous appointments separately with status badges and timeline history. | High | `GET /api/v1/appointments` filters accurately by `upcoming`/`past` and `status`. |
| FR-B7 | Customers shall cancel their own `pending` or `confirmed` future appointments with an optional reason. | High | Status changes to `cancelled`, audit entry recorded, and slot immediately released. |
| FR-B8 | Customers shall reschedule their own `pending` or `confirmed` future appointments to another valid open slot. | High | Reschedule executes atomically, releasing old slot only when new slot succeeds. |
| FR-B9 | Customers shall submit activity reports against providers or appointments for admin review. | Medium | Report persisted in `activity_reports` with `open` status. |

### FR-C: Service Provider Dashboard & Management

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-C1 | Providers shall complete business onboarding (`business_name`, `category`, `description`, `address`, `city`, `timezone`) entering `pending` approval status. | High | `service_providers` row created for authenticated `provider` user. |
| FR-C2 | Providers shall create, update, activate/deactivate, and delete their own services (`name`, `duration_minutes`, `buffer_minutes`, `price_cents`). | High | Deleted/deactivated rules prevent breaking historical appointment FK references. |
| FR-C3 | Providers shall configure recurring weekly working days and start/end time windows (`day_of_week` 0-6). | High | Overlapping windows on the same day are rejected with `400`. |
| FR-C4 | Providers shall configure date-specific exceptions (holidays/closures or custom special hours). | Medium | Slot engine prioritizes `provider_availability_exceptions` over weekly template. |
| FR-C5 | Providers shall view incoming booking requests (`pending`) and full appointment schedule/history in list and calendar views. | High | Filterable by status and date range; scoped strictly to `provider_id`. |
| FR-C6 | Providers shall accept (`pending` -> `confirmed`) or reject (`pending` -> `rejected`) incoming appointment requests. | High | Rejection releases the booked slot immediately and logs reason in status history. |
| FR-C7 | Providers shall update active appointments through valid lifecycle states (`in_progress`, `completed`, `no_show`, `cancelled`). | High | Invalid transitions (e.g., `completed` -> `pending`) return `422 INVALID_STATUS_TRANSITION`. |
| FR-C8 | Providers shall view dashboard summary metrics (pending requests, today's bookings, completion count). | Medium | Counts reflect real database state for the authenticated provider. |

### FR-D: Administrator Governance

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-D1 | Admins shall view platform KPIs (total users, pending/approved/suspended providers, appointment stats, open reports). | High | Admin overview endpoint aggregates live database counts. |
| FR-D2 | Admins shall view all customers and activate or suspend customer accounts. | High | Toggling `is_active` updates DB and restricts suspended customer actions. |
| FR-D3 | Admins shall review pending provider applications and approve, reject, suspend, or reactivate provider accounts. | High | Approval transitions provider to `approved` and exposes them in public directory; suspension hides them. |
| FR-D4 | Admins shall monitor all appointments across the platform and cancel problematic bookings if required. | High | Filterable by status, provider, customer, and date range. |
| FR-D5 | Admins shall review, investigate (`under_review`), resolve, or dismiss user-submitted activity reports with internal `admin_notes`. | High | Report updates log `resolved_by` and `resolved_at`. |

### FR-E: Appointment Integrity & Business Rules

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-E1 | A time slot shall never be booked by two customers concurrently or sequentially while active. | Critical | PostgreSQL GIST exclusion constraint + transactional RPC guarantees 1 winner, `409` for losers. |
| FR-E2 | Past dates and past time slots (`start_at <= now()`) shall be rejected by the backend and database. | Critical | API and RPC return `400`/`422` for past timestamps. |
| FR-E3 | Slots outside provider availability or on closed exception dates shall be rejected. | Critical | Verified inside `create_appointment_atomic` and `reschedule_appointment_atomic`. |
| FR-E4 | Every appointment creation and status/time change shall append an immutable row to `appointment_status_history`. | High | Audit timeline preserves `previous_status`, `new_status`, `changed_by`, `reason`, timestamp. |
| FR-E5 | Customers cannot book appointments with unapproved/suspended providers or inactive services. | Critical | Checked atomically inside DB transaction. |

### FR-F: User Interface & Experience

| ID | Requirement | Priority | Verification Criteria |
|---|---|---|---|
| FR-F1 | Responsive UI supporting mobile (`>=375px`), tablet (`768px`), and desktop (`1280px+`) viewports. | High | No horizontal overflow; accessible mobile navigation drawer. |
| FR-F2 | Dedicated role-based layouts for Customer, Provider, and Admin dashboards. | High | Clear navigation, role indicators, and route protection. |
| FR-F3 | Interactive appointment calendar and slot picker displaying provider-timezone slots clearly. | High | Disabled/unavailable states and timezone labels shown unambiguously. |
| FR-F4 | Consistent loading skeletons, actionable error banners, toast notifications, and empty states. | High | Every async page/table handles loading, empty, and error states gracefully. |
| FR-F5 | Client-side schema validation (Zod + React Hook Form) paired with matching backend Zod validation. | High | Clear inline field errors before submit plus server error mapping. |

---

## 2. Non-Functional Requirements

| Category | Requirement | Target / Implementation Standard |
|---|---|---|
| **Security** | Zero secret leakage; strict auth & authorization | `SUPABASE_SERVICE_ROLE_KEY` restricted to backend; JWT verified server-side; PostgreSQL RLS enabled on all tables. |
| **Data Integrity** | ACID transactions & DB-level invariants | PostgreSQL foreign keys, CHECK constraints, and `btree_gist` exclusion constraints prevent invalid states regardless of caller. |
| **Performance** | Responsive slot lookup & paginated lists | Indexed queries (`provider_id`, `customer_id`, `start_at`, `status`); slot calculation `< 250ms` p95; list endpoints paginated (`limit`/`offset`). |
| **Concurrency** | Safe parallel booking handling | Row-level locking (`FOR UPDATE`) + GIST exclusion ensures deterministic `409 Conflict` under concurrent bursts. |
| **Reliability** | Graceful error handling & structured logging | Centralized Express error handler returning uniform JSON error payloads without leaking stack traces in production. |
| **Maintainability** | Modular TypeScript architecture | Strict TypeScript (`strict: true`), shared validation patterns, modular controllers/services/repositories. |
| **Usability & Accessibility** | Clean shadcn/ui design system | Semantic HTML, keyboard-navigable dialogs/dropdowns, WCAG AA contrast, mobile-first spacing. |
| **Deployability** | Cloud-ready 12-factor configuration | All secrets & origins driven by environment variables; ready for Vercel (frontend), Render (backend), Supabase (DB). |
