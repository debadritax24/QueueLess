# Testing Plan, Test Cases & Edge-Case Matrix — QueueLess

## 1. Testing Strategy

QueueLess uses a multi-layered verification strategy covering business rules, API contracts, concurrency guarantees, security boundaries, and responsive UI workflows:

1. **Unit Tests (Vitest):** Slot generation math, timezone conversions, state machine transitions, Zod validation schemas, and error mappers.
2. **API Integration Tests (Vitest + Supertest):** Full Express middleware + controller + Supabase/PostgreSQL RPC integration verifying HTTP status codes, auth guards, ownership checks, and database persistence.
3. **Database & Concurrency Tests:** Simultaneous `Promise.all` booking stress tests verifying the `btree_gist` exclusion constraint and atomic RPCs under race conditions.
4. **Frontend Component & E2E Tests (Playwright / React Testing Library):** Booking calendar UI, loading/error/empty states, responsive breakpoints, and multi-role journeys.

> **Current Status:** Backend unit, API integration, and concurrency race suites implemented and verified (`11/11` passing with Vitest + Supertest against `InMemoryDataStore`). Frontend production build & strict type/lint verification passed (`24/24` Next.js static/dynamic routes). HTTP production server smoke checks passed (`HTTP 200` on 9 public/auth/provider routes, `HTTP 307` middleware redirects on 3 protected routes, `HTTP 200` on `/api/v1/health`). Live Supabase database E2E verification pending secret `SUPABASE_SERVICE_ROLE_KEY` configuration in `.env`.

---

## 2. Core Functional & Security Test Cases

### A. Authentication & Authorization (`AUTH-*`)

| ID | Scenario | Expected Result | Status |
|---|---|---|---|
| `TC-AUTH-01` | Register customer with valid email/password | Creates `auth.users` + `profiles` (`role = 'customer'`, `is_active = true`) | Planned |
| `TC-AUTH-02` | Attempt signup passing `role: 'admin'` in metadata | Trigger overrides role to `'customer'`; cannot self-elevate to admin | Planned |
| `TC-AUTH-03` | Call `GET /api/v1/appointments` without `Authorization` header | Returns `401 UNAUTHORIZED` | Planned |
| `TC-AUTH-04` | Customer calls `PATCH /api/v1/admin/providers/:id/approval` | Returns `403 FORBIDDEN_ROLE` | Planned |
| `TC-AUTH-05` | Suspended customer (`is_active = false`) calls `POST /api/v1/appointments` | Returns `403 ACCOUNT_SUSPENDED` | Planned |

### B. Discovery & Real-Time Slot Engine (`SLOT-*`)

| ID | Scenario | Expected Result | Status |
|---|---|---|---|
| `TC-SLOT-01` | Query providers list with pending & suspended providers in DB | Only `approval_status = 'approved'` providers returned | Planned |
| `TC-SLOT-02` | Query slots for a date in the past | Returns `[]` or `422` without bookable past slots | Planned |
| `TC-SLOT-03` | Query slots on today's date mid-day | Elapsed slots before `now()` + lead time are excluded; later open slots returned | Planned |
| `TC-SLOT-04` | Provider marks date as `is_closed = true` in exceptions | Slot endpoint returns `slots: []` despite recurring weekly availability | Planned |
| `TC-SLOT-05` | Provider sets custom exception hours (`10:00–12:00`) | Slot endpoint uses custom hours instead of weekly template | Planned |
| `TC-SLOT-06` | Service has `duration = 45m`, `buffer = 15m`, booking exists `10:00–10:45` | Next available slot starts at `11:00` (respecting 15m buffer until `11:00`) | Planned |

### C. Transactional Booking, Concurrency & Lifecycle (`BOOK-*`)

| ID | Scenario | Expected Result | Status |
|---|---|---|---|
| `TC-BOOK-01` | Customer books valid future open slot (`auto_confirm = false`) | Returns `201 Created`, `status = 'pending'`, 1 row added to `appointment_status_history` | Planned |
| `TC-BOOK-02` | **Concurrency Race:** 10 parallel requests hit `POST /appointments` for same `(provider, start_at)` | Exactly **1** returns `201 Created`; **9** return `409 SLOT_CONFLICT` | Planned |
| `TC-BOOK-03` | Customer books slot overlapping existing `pending` or `confirmed` booking | Rejected with `409 SLOT_CONFLICT` | Planned |
| `TC-BOOK-04` | Customer attempts to book a past timestamp directly via API | Rejected with `422 OUTSIDE_AVAILABILITY` / `400` | Planned |
| `TC-BOOK-05` | Customer books slot of an `inactive` service or `suspended` provider | Rejected cleanly inside atomic RPC | Planned |
| `TC-BOOK-06` | Customer A tries to cancel or view Customer B's appointment | Returns `403 FORBIDDEN_RESOURCE` | Planned |
| `TC-BOOK-07` | Customer cancels `confirmed` appointment -> Customer C checks & books same slot | Cancellation returns `200`; slot immediately appears open and succeeds (`201`) for Customer C | Planned |
| `TC-BOOK-08` | Customer reschedules `confirmed` appointment to occupied slot | Returns `409 SLOT_CONFLICT`; original appointment remains intact at original time | Planned |
| `TC-BOOK-09` | Customer reschedules `pending` appointment to free future slot | Returns `200`; new slot locked, old slot freed, history logs reschedule metadata | Planned |

### D. Provider & Admin Business Rules (`PROV-*`, `ADMIN-*`)

| ID | Scenario | Expected Result | Status |
|---|---|---|---|
| `TC-PROV-01` | Provider A tries to edit Provider B's service or accept Provider B's booking | Returns `403 FORBIDDEN_RESOURCE` | Planned |
| `TC-PROV-02` | Provider updates service price from `$50` to `$70` | Existing appointments retain `price_cents_snapshot = 5000`; new bookings use `7000` | Planned |
| `TC-PROV-03` | Provider submits overlapping availability windows (`09:00–13:00` and `12:00–15:00`) | Returns `400 VALIDATION_ERROR` | Planned |
| `TC-PROV-04` | Provider transitions `pending` -> `rejected` | Returns `200`, slot immediately released, reason saved in history | Planned |
| `TC-PROV-05` | Provider attempts invalid transition `completed` -> `confirmed` or `cancelled` -> `in_progress` | Returns `422 INVALID_STATUS_TRANSITION` | Planned |
| `TC-ADMIN-01` | Admin approves `pending` provider | Provider transitions to `approved` and appears in `GET /api/v1/providers` | Planned |
| `TC-ADMIN-02` | Admin suspends active provider | Provider hidden from public search and cannot receive new bookings | Planned |
| `TC-ADMIN-03` | Customer submits report -> Admin reviews and resolves with notes | Report transitions `open` -> `resolved`, storing `resolved_by` and `resolved_at` | Planned |

---

## 3. Real-World Edge Cases Covered

1. **Back-to-Back Bookings:** `[10:00, 10:30)` and `[10:30, 11:00)` (with `buffer = 0`) are permitted because PostgreSQL uses half-open range `'[)'`.
2. **Timezone & DST Boundaries:** Provider schedules are stored as `time` in `provider.timezone` and converted explicitly to UTC `timestamptz` for storage and overlap detection, avoiding UTC-vs-local off-by-one date bugs.
3. **Deleted Service Protection:** Services referenced by historical appointments cannot be hard-deleted (`ON DELETE RESTRICT` + API guidance to deactivate via `is_active = false`), preserving historical integrity.
4. **Mid-Booking Provider Suspension:** Even if a customer already loaded a provider's page before suspension, the atomic DB RPC checks `approval_status = 'approved'` inside the transaction lock before inserting.
5. **Admin Self-Lockout Guard:** Backend explicitly blocks an admin from setting their own `is_active = false`.

---

## 4. Test Execution Log Template

| Run Date | Suite | Total | Passed | Failed | Notes / Environment |
|---|---|---|---|---|---|
| 2026-11-27 | Backend Unit (`tests/slots.test.ts`) | 5 | 5 | 0 | Slot generation, buffers, exceptions, overlap detection, state machine (`vitest`) |
| 2026-11-27 | Backend API & Concurrency (`tests/api.integration.test.ts`) | 6 | 6 | 0 | Auth/RBAC, 10-way concurrent booking lock, cancel slot release, reschedule rollback, admin moderation (`supertest`) |
| 2026-11-27 | Backend Typecheck & Build (`tsc`) | 1 | 1 | 0 | `tsc --noEmit` & `tsc -p tsconfig.json` |
| 2026-11-27 | Frontend Typecheck, Lint & Prod Build (`next build`) | 1 | 1 | 0 | `tsc --noEmit`, ESLint (`0` warnings/errors), and Next.js 15 App Router build (`24/24` pages) |
| 2026-11-27 | Frontend SSR/Static Route Smoke Check (`next start`) | 9 | 9 | 0 | Verified HTTP `200` on `/`, `/explore`, `/providers/harbor-care-dental`, `/login`, `/register`, `/about`, `/contact`, `/privacy`, `/terms` |
| 2026-12-10 | Full Regression Suite (`typecheck`, `lint`, `test`, `build`) | 4 | 4 | 0 | `tsc --noEmit`, `eslint` (`0` warnings/errors), Vitest (`11/11` passing), `next build` (`24/24` routes) |
| 2026-12-10 | Production HTTP Smoke Check (`next start -p 3010`, Express `:4010`) | 13 | 13 | 0 | HTTP `200` (`0` error hits) on 9 public/auth/provider routes including `/providers/indiranagar-dental-studio`; expected HTTP `307` redirects on `/dashboard/appointments`, `/provider`, `/admin`; HTTP `200` on `/api/v1/health` (`database: not_configured_or_unreachable` inside network-isolated sandbox) |
| *Pending `.env` setup* | Live Supabase RPC & Playwright E2E | — | — | — | Requires Secret `SUPABASE_SERVICE_ROLE_KEY` in `.env` & Chromium Playwright install; push `004_india_defaults.sql` via `npm run db:push` |
