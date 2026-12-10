# REST API Documentation — QueueLess (`/api/v1`)

## 1. Conventions

- **Base URL (Local):** `http://localhost:4000/api/v1`
- **Base URL (Production):** `https://queueless-api.onrender.com/api/v1`
- **Content-Type:** `application/json`
- **Authentication:** Bearer Token issued by Supabase Auth:
  ```http
  Authorization: Bearer <supabase_access_token>
  ```
- **Timestamps:** ISO-8601 UTC strings (e.g., `"2026-12-01T09:30:00.000Z"`). Local business calendar dates use `YYYY-MM-DD`.

### Standard Response Envelopes

**Success:**
```json
{
  "success": true,
  "data": { },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42
  }
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "SLOT_CONFLICT",
    "message": "The selected appointment slot is no longer available.",
    "details": [],
    "requestId": "req_9f83a1b2"
  }
}
```

### Standard Error Codes

| HTTP Status | `error.code` | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Request body, params, or query failed Zod validation |
| `401` | `UNAUTHORIZED` | Missing, expired, or invalid Bearer JWT |
| `403` | `FORBIDDEN_ROLE` | User role lacks permission for endpoint |
| `403` | `FORBIDDEN_RESOURCE` | User does not own the target resource |
| `403` | `ACCOUNT_SUSPENDED` | Authenticated user's `is_active` is `false` |
| `404` | `NOT_FOUND` | Requested provider, service, or appointment not found |
| `409` | `SLOT_CONFLICT` | Requested slot overlaps an active booking |
| `409` | `DUPLICATE_RESOURCE` | Unique constraint violation (e.g., duplicate service name) |
| `422` | `INVALID_STATUS_TRANSITION` | Appointment transition violates business state machine |
| `422` | `OUTSIDE_AVAILABILITY` | Requested time is outside working hours, closed exception, or in the past |
| `429` | `TOO_MANY_REQUESTS` | Rate limit exceeded |
| `500` | `INTERNAL_ERROR` | Unexpected server failure (details omitted in prod) |

---

## 2. Health & System Endpoints

### `GET /api/v1/health`
Public health check verifying API readiness and PostgreSQL connectivity.

- **Auth:** Public
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "database": "connected",
      "timestamp": "2026-11-27T12:00:00.000Z"
    }
  }
  ```

---

## 3. Authentication & Profile Endpoints

*(Signup, Login, Password Reset, and Token Refresh occur directly via Supabase Auth JS SDK on the frontend, followed by syncing/querying profile state here.)*

### `GET /api/v1/auth/me`
Returns the authenticated user's `profiles` record and, if `role === 'provider'`, their `service_providers` summary.

- **Auth:** Authenticated (`customer`, `provider`, `admin`)
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "profile": {
        "id": "uuid",
        "email": "alex@example.com",
        "full_name": "Alex Rivera",
        "phone": "+1-555-0101",
        "role": "provider",
        "is_active": true,
        "timezone": "America/New_York"
      },
      "provider": {
        "id": "uuid",
        "business_name": "Rivera Dental Studio",
        "slug": "rivera-dental-studio",
        "approval_status": "approved"
      }
    }
  }
  ```

### `PATCH /api/v1/auth/me`
Updates editable fields on the authenticated user's profile. (`role` and `is_active` are immutable here.)

- **Auth:** Authenticated
- **Request Body:**
  ```json
  {
    "full_name": "Alex Rivera",
    "phone": "+1-555-0199",
    "timezone": "America/New_York",
    "avatar_url": "https://cdn.example.com/avatar.png"
  }
  ```
- **Response `200 OK`:** Updated profile object.

### `POST /api/v1/auth/provider-onboarding`
Creates or updates the initial `service_providers` business record for an authenticated `provider` user (`approval_status` defaults to `'pending'`).

- **Auth:** Authenticated (`provider`)
- **Request Body:**
  ```json
  {
    "business_name": "Glow Hair Studio",
    "category": "salon",
    "description": "Modern haircuts, styling, and organic treatments.",
    "address": "240 Oak Street",
    "city": "Austin",
    "phone": "+1-555-0142",
    "timezone": "America/Chicago",
    "auto_confirm_bookings": false
  }
  ```
- **Response `201 Created`:** Created `service_providers` object (`approval_status: "pending"`).

---

## 4. Public Discovery & Slot Endpoints

### `GET /api/v1/providers`
Search and filter approved service providers.

- **Auth:** Public
- **Query Parameters:**
  - `q` (optional): search term across `business_name` and `description`
  - `category` (optional): `clinic | salon | tutor | repair | consulting | fitness | other`
  - `city` (optional): case-insensitive city filter
  - `page` (default `1`), `limit` (default `12`, max `50`)
- **Response `200 OK`:** Paginated list of approved providers with active service count & price range summary.

### `GET /api/v1/providers/:slugOrId`
Retrieve a single approved provider's profile, active services, and weekly working hours.

- **Auth:** Public
- **Response `200 OK`:** Provider object + `services[]` + `availability[]`. Returns `404` if not found or not `approved` (unless requested by the owning provider or an admin).

### `GET /api/v1/providers/:providerId/slots`
Compute real-time open slots for a provider, service, and date.

- **Auth:** Public
- **Query Parameters (Required):**
  - `serviceId` (`uuid`)
  - `date` (`YYYY-MM-DD` in provider's timezone)
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "provider_id": "uuid",
      "service_id": "uuid",
      "date": "2026-12-02",
      "timezone": "America/New_York",
      "duration_minutes": 30,
      "buffer_minutes": 10,
      "slots": [
        {
          "start_at": "2026-12-02T14:00:00.000Z",
          "end_at": "2026-12-02T14:30:00.000Z",
          "local_start": "09:00",
          "local_end": "09:30"
        }
      ]
    }
  }
  ```

### `GET /api/v1/services`
Search active services across all approved providers.

- **Auth:** Public
- **Query Parameters:** `q`, `category`, `city`, `minPriceCents`, `maxPriceCents`, `maxDuration`, `sort` (`price_asc | price_desc | duration_asc`), `page`, `limit`.
- **Response `200 OK`:** Paginated list of active services joined with minimal provider info.

---

## 5. Customer Appointment Endpoints

### `POST /api/v1/appointments`
Book an appointment atomically.

- **Auth:** Authenticated (`customer`)
- **Request Body:**
  ```json
  {
    "provider_id": "uuid",
    "service_id": "uuid",
    "start_at": "2026-12-02T14:00:00.000Z",
    "customer_notes": "First visit, sensitivity check requested."
  }
  ```
- **Validation Rules:**
  - `provider_id` must be `'approved'` and owner active.
  - `service_id` must belong to `provider_id` and `is_active = true`.
  - `start_at` must be in the future (respecting minimum lead time) and inside open availability.
  - Must not overlap active bookings (enforced by atomic RPC + GIST constraint).
- **Response `201 Created`:** Created appointment object (`status: "pending"` or `"confirmed"`).
- **Error `409 SLOT_CONFLICT`:** Slot taken concurrently or unavailable.

### `GET /api/v1/appointments`
List the authenticated customer's appointments.

- **Auth:** Authenticated (`customer`)
- **Query Parameters:**
  - `scope`: `upcoming | past | all` (default `all`)
  - `status`: optional comma-separated status filter
  - `page`, `limit`
- **Response `200 OK`:** Paginated appointments with provider and service summaries.

### `GET /api/v1/appointments/:id`
Retrieve appointment details and full `appointment_status_history` timeline.

- **Auth:** Authenticated (must be the booking's `customer`, the target `provider` owner, or `admin`).
- **Response `200 OK`:** Appointment record + `history[]`.

### `PATCH /api/v1/appointments/:id/reschedule`
Atomically reschedule an existing `pending` or `confirmed` future appointment.

- **Auth:** Authenticated (`customer` owning the appointment)
- **Request Body:**
  ```json
  {
    "new_start_at": "2026-12-03T15:30:00.000Z",
    "reason": "Schedule conflict at work"
  }
  ```
- **Response `200 OK`:** Updated appointment record + updated `reschedule_count`.
- **Errors:** `409 SLOT_CONFLICT`, `422 INVALID_STATUS_TRANSITION`, `422 OUTSIDE_AVAILABILITY`.

### `PATCH /api/v1/appointments/:id/cancel`
Cancel a `pending` or `confirmed` future appointment, releasing the slot immediately.

- **Auth:** Authenticated (`customer` owning the appointment)
- **Request Body:**
  ```json
  {
    "reason": "Unable to attend due to travel"
  }
  ```
- **Response `200 OK`:** Updated appointment with `status: "cancelled"`.

---

## 6. Service Provider Endpoints

All endpoints under `/api/v1/provider/*` require an authenticated user with `role === 'provider'` and an existing `service_providers` record (scoped strictly to their `provider.id`).

### `GET /api/v1/provider/profile` & `PATCH /api/v1/provider/profile`
Read or update business info (`business_name`, `category`, `description`, `address`, `city`, `phone`, `timezone`, `auto_confirm_bookings`). Cannot self-modify `approval_status`.

### `GET /api/v1/provider/services`
List all services (active and inactive) belonging to the provider.

### `POST /api/v1/provider/services`
Create a new service.
- **Request Body:**
  ```json
  {
    "name": "Deep Tissue Massage (60m)",
    "description": "Focused muscle recovery session.",
    "category": "therapy",
    "duration_minutes": 60,
    "buffer_minutes": 15,
    "price_cents": 8500,
    "currency": "USD"
  }
  ```
- **Response `201 Created`:** Created service.

### `PATCH /api/v1/provider/services/:serviceId`
Update service attributes or toggle `is_active`. Existing appointments retain snapshotted price/duration.

### `DELETE /api/v1/provider/services/:serviceId`
Deletes a service if it has zero historical appointments; otherwise returns `409` or instructs deactivation (`is_active = false`) to preserve appointment history.

### `GET /api/v1/provider/availability` & `PUT /api/v1/provider/availability`
Read or atomically replace the provider's weekly recurring working windows.
- **`PUT` Request Body:**
  ```json
  {
    "windows": [
      { "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "is_available": true },
      { "day_of_week": 1, "start_time": "14:00", "end_time": "18:00", "is_available": true }
    ]
  }
  ```
- **Validation:** Overlapping windows on the same `day_of_week` return `400 VALIDATION_ERROR`.

### `GET /api/v1/provider/availability/exceptions`, `POST /api/v1/provider/availability/exceptions`, `DELETE /api/v1/provider/availability/exceptions/:exceptionId`
Create or remove date-specific closures (`is_closed: true`) or custom hours (`is_closed: false`, `start_time`, `end_time`).

### `GET /api/v1/provider/appointments`
List provider's incoming requests and scheduled/historical appointments.
- **Query Parameters:** `view` (`incoming | upcoming | history | all`), `status`, `dateFrom`, `dateTo`, `page`, `limit`.

### `PATCH /api/v1/provider/appointments/:id/status`
Transition appointment status according to the provider state machine.
- **Request Body:**
  ```json
  {
    "status": "confirmed",
    "reason": "Approved and room reserved.",
    "provider_notes": "Please arrive 5 minutes early."
  }
  ```
- **Allowed Transitions:**
  - `pending` -> `confirmed` | `rejected`
  - `confirmed` -> `in_progress` | `completed` | `no_show` | `cancelled`
  - `in_progress` -> `completed`
- **Response `200 OK`:** Updated appointment + new status history entry.
- **Error `422 INVALID_STATUS_TRANSITION`:** Any disallowed state transition.

### `GET /api/v1/provider/analytics`
Returns KPI summary: `pending_count`, `today_confirmed_count`, `completed_30d_count`, `cancelled_30d_count`, `estimated_revenue_30d_cents`.

---

## 7. Activity Reporting Endpoints

### `POST /api/v1/reports`
Allows any active authenticated `customer` or `provider` to report suspicious or abusive activity.
- **Request Body:**
  ```json
  {
    "target_type": "provider",
    "target_provider_id": "uuid",
    "target_appointment_id": "uuid",
    "reason_category": "scheduling_abuse",
    "description": "Provider repeatedly cancels confirmed appointments without notice."
  }
  ```
- **Response `201 Created`:** Created report (`status: "open"`).

### `GET /api/v1/reports/mine`
Returns reports submitted by the authenticated user.

---

## 8. Administrator Endpoints

All endpoints under `/api/v1/admin/*` require `role === 'admin'`.

### `GET /api/v1/admin/overview`
Platform-wide metrics (users by role, providers by approval status, appointments by status, open report count).

### `GET /api/v1/admin/users`
Paginated customer/user directory (`q`, `role`, `is_active`).

### `PATCH /api/v1/admin/users/:userId/status`
Activate or suspend a user account (`is_active: boolean`). Admins cannot suspend themselves.

### `GET /api/v1/admin/providers`
Paginated list of all providers filterable by `approval_status` (`pending | approved | rejected | suspended`), `category`, `q`.

### `PATCH /api/v1/admin/providers/:providerId/approval`
Moderate provider account status.
- **Request Body:**
  ```json
  {
    "approval_status": "approved",
    "status_reason": "Business registration verified."
  }
  ```
- **Allowed `approval_status` values:** `approved`, `rejected`, `suspended`.

### `GET /api/v1/admin/appointments`
Monitor all appointments across the platform (`providerId`, `customerId`, `status`, `dateFrom`, `dateTo`, `page`, `limit`).

### `PATCH /api/v1/admin/appointments/:id/cancel`
Force-cancel an active appointment for moderation/safety reasons (`reason` required), releasing the slot and logging `changed_by_role: 'admin'`.

### `GET /api/v1/admin/reports` & `PATCH /api/v1/admin/reports/:reportId`
List and triage activity reports (`status`: `under_review | resolved | dismissed`, `admin_notes`).
