# Database Design — QueueLess (Supabase PostgreSQL)

## 1. Design Principles

- **Primary Database:** Supabase PostgreSQL 15+ with `pgcrypto` and `btree_gist` extensions enabled.
- **Referential Integrity:** Strict foreign keys (`ON DELETE CASCADE` for configuration child tables, `ON DELETE RESTRICT` for historical appointments/reports so audit records are never silently orphaned).
- **Database-Enforced Concurrency:** A `btree_gist` exclusion constraint on `appointments` makes overlapping active bookings physically impossible at the storage/index layer.
- **Immutable Audit Trail:** `appointment_status_history` captures every appointment creation, status change, and reschedule with actor identity and timestamp.
- **Price & Duration Snapshotting:** `appointments` stores `price_cents_snapshot` and `duration_minutes_snapshot` at booking time so future edits to `services` never retroactively alter past bookings.
- **Row Level Security (RLS):** Enabled on every public table as defense-in-depth alongside Express server-side authorization.

---

## 2. Custom PostgreSQL Enum Types

| Enum Name | Values | Usage |
|---|---|---|
| `user_role` | `'customer'`, `'provider'`, `'admin'` | `profiles.role`, `appointment_status_history.changed_by_role` |
| `provider_category` | `'clinic'`, `'salon'`, `'tutor'`, `'repair'`, `'consulting'`, `'fitness'`, `'other'` | `service_providers.category` |
| `provider_approval_status` | `'pending'`, `'approved'`, `'rejected'`, `'suspended'` | `service_providers.approval_status` |
| `appointment_status` | `'pending'`, `'confirmed'`, `'in_progress'`, `'completed'`, `'cancelled'`, `'rejected'`, `'no_show'` | `appointments.status`, `appointment_status_history` |
| `report_target_type` | `'provider'`, `'customer'`, `'appointment'`, `'service'` | `activity_reports.target_type` |
| `report_status` | `'open'`, `'under_review'`, `'resolved'`, `'dismissed'` | `activity_reports.status` |

---

## 3. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    PROFILES ||--o| SERVICE_PROVIDERS : "user_id"
    PROFILES ||--o{ APPOINTMENTS : "customer_id"
    PROFILES ||--o{ APPOINTMENT_STATUS_HISTORY : "changed_by"
    PROFILES ||--o{ ACTIVITY_REPORTS : "reporter_id"
    SERVICE_PROVIDERS ||--o{ SERVICES : "provider_id"
    SERVICE_PROVIDERS ||--o{ PROVIDER_AVAILABILITY : "provider_id"
    SERVICE_PROVIDERS ||--o{ PROVIDER_AVAILABILITY_EXCEPTIONS : "provider_id"
    SERVICE_PROVIDERS ||--o{ APPOINTMENTS : "provider_id"
    SERVICES ||--o{ APPOINTMENTS : "service_id"
    APPOINTMENTS ||--o{ APPOINTMENT_STATUS_HISTORY : "appointment_id"
    APPOINTMENTS ||--o{ ACTIVITY_REPORTS : "target_appointment_id"
```

---

## 4. Table Definitions, Constraints & Indexes

### 4.1 `public.profiles`
Stores user application metadata linked 1:1 to `auth.users`. Automatically populated on signup via a PostgreSQL trigger (`handle_new_user`), which restricts self-assigned roles strictly to `'customer'` or `'provider'` (ignoring or rejecting `'admin'`).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth user ID |
| `email` | `text` | `NOT NULL UNIQUE` | User email synced from Auth |
| `full_name` | `text` | `NOT NULL CHECK (char_length(trim(full_name)) >= 2)` | Display name |
| `phone` | `text` | `NULL` | Optional contact number |
| `avatar_url` | `text` | `NULL` | Profile photo URL |
| `role` | `user_role` | `NOT NULL DEFAULT 'customer'` | User role |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | False when suspended by admin |
| `timezone` | `text` | `NOT NULL DEFAULT 'UTC'` | IANA timezone (e.g. `Asia/Kolkata`) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated via trigger |

**Indexes:**
- `idx_profiles_role_active` on `(role, is_active)`

---

### 4.2 `public.service_providers`
Stores business details and moderation status for users with `role = 'provider'`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Provider ID |
| `user_id` | `uuid` | `NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE` | Owning user profile |
| `business_name` | `text` | `NOT NULL CHECK (char_length(trim(business_name)) >= 2)` | Public business title |
| `slug` | `text` | `NOT NULL UNIQUE` | URL-friendly unique identifier |
| `category` | `provider_category` | `NOT NULL` | Business vertical |
| `description` | `text` | `NULL` | About business & policies |
| `address` | `text` | `NULL` | Street address |
| `city` | `text` | `NULL` | City for filtering |
| `phone` | `text` | `NULL` | Business phone |
| `timezone` | `text` | `NOT NULL DEFAULT 'UTC'` | Business calendar IANA timezone |
| `approval_status` | `provider_approval_status` | `NOT NULL DEFAULT 'pending'` | Admin moderation state |
| `auto_confirm_bookings` | `boolean` | `NOT NULL DEFAULT false` | False = manual accept/reject (`pending`); True = auto `confirmed` |
| `status_reason` | `text` | `NULL` | Admin note on rejection/suspension |
| `reviewed_by` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Reviewing admin ID |
| `reviewed_at` | `timestamptz` | `NULL` | Approval/suspension timestamp |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated timestamp |

**Indexes:**
- `idx_providers_approval_category_city` on `(approval_status, category, city)`
- `idx_providers_slug` on `(slug)`

---

### 4.3 `public.services`
Catalog of bookable services offered by a service provider.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Service ID |
| `provider_id` | `uuid` | `NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE` | Owning provider |
| `name` | `text` | `NOT NULL CHECK (char_length(trim(name)) >= 2)` | Service name |
| `description` | `text` | `NULL` | Scope / preparation details |
| `category` | `text` | `NOT NULL` | Service sub-category |
| `duration_minutes` | `integer` | `NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480)` | Appointment length |
| `buffer_minutes` | `integer` | `NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 120)` | Cleanup/gap time after service |
| `price_cents` | `integer` | `NOT NULL CHECK (price_cents >= 0)` | Price in minor currency units |
| `currency` | `text` | `NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3)` | ISO 4217 currency code |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Toggle visibility without breaking historical FKs |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated timestamp |

**Constraints & Indexes:**
- `uq_services_provider_name`: `UNIQUE (provider_id, name)`
- `idx_services_provider_active` on `(provider_id, is_active)`
- `idx_services_category_price` on `(category, price_cents)` WHERE `is_active = true`

---

### 4.4 `public.provider_availability`
Recurring weekly schedule windows (multiple shifts per day supported, e.g., morning and afternoon).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Availability rule ID |
| `provider_id` | `uuid` | `NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE` | Owning provider |
| `day_of_week` | `smallint` | `NOT NULL CHECK (day_of_week BETWEEN 0 AND 6)` | `0` = Sunday ... `6` = Saturday |
| `start_time` | `time` | `NOT NULL` | Shift start (in provider's timezone) |
| `end_time` | `time` | `NOT NULL` | Shift end (in provider's timezone) |
| `is_available` | `boolean` | `NOT NULL DEFAULT true` | Enables toggling a shift off |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Updated timestamp |

**Constraints & Indexes:**
- `chk_availability_time_order`: `CHECK (end_time > start_time)`
- `uq_provider_availability_slot`: `UNIQUE (provider_id, day_of_week, start_time, end_time)`
- `idx_provider_availability_lookup` on `(provider_id, day_of_week)` WHERE `is_available = true`
- Overlapping shift validation enforced in backend + database trigger checking same `(provider_id, day_of_week)` active windows do not overlap.

---

### 4.5 `public.provider_availability_exceptions`
Date-specific overrides (holidays, sick days, or custom weekend hours) that override `provider_availability` for a single calendar date.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Exception ID |
| `provider_id` | `uuid` | `NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE` | Owning provider |
| `exception_date` | `date` | `NOT NULL` | Calendar date in provider's timezone |
| `is_closed` | `boolean` | `NOT NULL DEFAULT true` | `true` = whole day closed |
| `start_time` | `time` | `NULL` | Custom opening time if `is_closed = false` |
| `end_time` | `time` | `NULL` | Custom closing time if `is_closed = false` |
| `reason` | `text` | `NULL` | Optional reason (e.g., "Public Holiday") |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |

**Constraints & Indexes:**
- `uq_provider_exception_date`: `UNIQUE (provider_id, exception_date)`
- `chk_exception_hours`: `CHECK ((is_closed = true AND start_time IS NULL AND end_time IS NULL) OR (is_closed = false AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time))`

---

### 4.6 `public.appointments`
Core transactional scheduling table.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Appointment ID |
| `customer_id` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Booking customer |
| `provider_id` | `uuid` | `NOT NULL REFERENCES public.service_providers(id) ON DELETE RESTRICT` | Target provider |
| `service_id` | `uuid` | `NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT` | Booked service |
| `appointment_date` | `date` | `NOT NULL` | Local calendar date in provider timezone |
| `start_at` | `timestamptz` | `NOT NULL` | UTC start timestamp |
| `end_at` | `timestamptz` | `NOT NULL` | UTC service end timestamp |
| `blocked_until` | `timestamptz` | `NOT NULL` | `end_at + buffer_minutes` |
| `status` | `appointment_status` | `NOT NULL DEFAULT 'pending'` | Current lifecycle status |
| `price_cents_snapshot` | `integer` | `NOT NULL CHECK (price_cents_snapshot >= 0)` | Price locked at booking |
| `duration_minutes_snapshot` | `integer` | `NOT NULL CHECK (duration_minutes_snapshot BETWEEN 5 AND 480)` | Duration locked at booking |
| `customer_notes` | `text` | `NULL` | Notes from customer |
| `provider_notes` | `text` | `NULL` | Notes from provider |
| `cancellation_reason` | `text` | `NULL` | Reason if cancelled/rejected |
| `cancelled_by` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Who cancelled |
| `reschedule_count` | `integer` | `NOT NULL DEFAULT 0 CHECK (reschedule_count >= 0)` | Number of reschedules |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated timestamp |

**Critical Constraints & Indexes:**
1. `chk_appointment_times`: `CHECK (end_at > start_at AND blocked_until >= end_at)`
2. **Zero Double-Booking Exclusion Constraint:**
   ```sql
   ALTER TABLE public.appointments
   ADD CONSTRAINT excl_appointments_no_provider_overlap
   EXCLUDE USING gist (
     provider_id WITH =,
     tstzrange(start_at, blocked_until, '[)') WITH &&
   )
   WHERE (status IN ('pending', 'confirmed', 'in_progress'));
   ```
   *Why this works:*
   - Half-open interval `'[)'` permits consecutive back-to-back bookings (`10:00–10:30` and `10:30–11:00`).
   - Partial `WHERE` predicate guarantees that `'cancelled'`, `'rejected'`, `'completed'`, and `'no_show'` bookings do not hold future locks—immediately releasing cancelled/rejected slots.
   - Enforced inside the PostgreSQL storage engine, even under concurrent race conditions.
3. **Query Indexes:**
   - `idx_appointments_customer_start` on `(customer_id, start_at DESC)`
   - `idx_appointments_provider_date_status` on `(provider_id, appointment_date, status)`
   - `idx_appointments_status_start` on `(status, start_at)`

---

### 4.7 `public.appointment_status_history`
Immutable audit ledger tracking initial booking, status changes, and reschedules.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | History entry ID |
| `appointment_id` | `uuid` | `NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE` | Target appointment |
| `previous_status` | `appointment_status` | `NULL` | `NULL` on initial creation |
| `new_status` | `appointment_status` | `NOT NULL` | Resulting status |
| `changed_by` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Acting user |
| `changed_by_role` | `user_role` | `NOT NULL` | Acting user's role |
| `reason` | `text` | `NULL` | Optional reason / note |
| `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Stores reschedule `old_start_at`/`new_start_at` etc. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Event timestamp |

**Indexes:**
- `idx_status_history_appointment_created` on `(appointment_id, created_at ASC)`

---

### 4.8 `public.activity_reports`
Tracks user-reported issues for administrator moderation.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Report ID |
| `reporter_id` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT` | Reporting user |
| `target_type` | `report_target_type` | `NOT NULL` | `'provider'`, `'customer'`, `'appointment'`, or `'service'` |
| `target_provider_id` | `uuid` | `REFERENCES public.service_providers(id) ON DELETE SET NULL` | Optional reported provider |
| `target_user_id` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Optional reported user |
| `target_appointment_id` | `uuid` | `REFERENCES public.appointments(id) ON DELETE SET NULL` | Optional reported booking |
| `reason_category` | `text` | `NOT NULL` | Category (`no_show_abuse`, `spam`, `fraud`, etc.) |
| `description` | `text` | `NOT NULL CHECK (char_length(trim(description)) >= 10)` | Detailed report explanation |
| `status` | `report_status` | `NOT NULL DEFAULT 'open'` | Admin triage state |
| `admin_notes` | `text` | `NULL` | Resolution notes |
| `resolved_by` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Admin who handled report |
| `resolved_at` | `timestamptz` | `NULL` | Resolution timestamp |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Created timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated timestamp |

**Constraints & Indexes:**
- `chk_report_has_target`: At least one of `target_provider_id`, `target_user_id`, or `target_appointment_id` must be `NOT NULL`.
- `idx_reports_status_created` on `(status, created_at DESC)`

---

## 5. Atomic PostgreSQL RPC Functions

To make booking and rescheduling transaction-safe regardless of parallel API traffic:

1. **`public.create_appointment_atomic(p_customer_id, p_provider_id, p_service_id, p_start_at, p_customer_notes)`**
   - Locks the `service_providers` row (`SELECT ... FOR UPDATE`) to serialize concurrent slot checks per provider.
   - Verifies customer `is_active = true`, provider `approval_status = 'approved'`, provider owner `is_active = true`, and `p_start_at > now()`.
   - Loads `services` row (`is_active = true`, `provider_id = p_provider_id`), computes `end_at` and `blocked_until`.
   - Converts `p_start_at` and `end_at` into `provider.timezone` and verifies the entire interval falls within an active `provider_availability_exceptions` window (if present for that date) or `provider_availability` weekly shift for that weekday, and does not cross midnight outside shift bounds.
   - Inserts into `appointments` (with `status` = `'confirmed'` if `auto_confirm_bookings` else `'pending'`). Catching `exclusion_violation` (`23P01`) raises `SLOT_CONFLICT`.
   - Inserts initial row into `appointment_status_history`.
   - Returns the created appointment record.

2. **`public.reschedule_appointment_atomic(p_appointment_id, p_actor_id, p_actor_role, p_new_start_at, p_reason)`**
   - Locks the `appointments` row (`FOR UPDATE`) and the `service_providers` row (`FOR UPDATE`).
   - Validates ownership (`customer_id = p_actor_id`), valid status (`pending` or `confirmed`), `p_new_start_at > now()`, and original `start_at > now()`.
   - Validates new slot against provider availability/exceptions and updates `start_at`, `end_at`, `blocked_until`, `appointment_date`, `reschedule_count = reschedule_count + 1` (relying on the GIST exclusion constraint to reject overlaps atomically).
   - Appends an `appointment_status_history` row recording `{ "action": "rescheduled", "old_start_at": ..., "new_start_at": ... }` in `metadata`.
