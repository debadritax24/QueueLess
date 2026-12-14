# System Architecture — QueueLess

## 1. Architectural Overview

QueueLess follows a **decoupled three-tier web architecture**:

1. **Presentation & Proxy Layer (`frontend/` — Public Vercel Service):**
   - Server and Client Components using Next.js 15 App Router, TypeScript, Tailwind CSS, and shadcn/ui.
   - Integrates with **Supabase Auth** (`@supabase/ssr`) using Node.js middleware (`runtime: 'nodejs'`) for session verification and server-side `/admin/*` role enforcement.
   - Proxies browser `/api/v1/*` requests through `frontend/src/app/api/v1/[...path]/route.ts` to the internal-only Express service via Vercel's `BACKEND_URL` service binding.
2. **Application & Business Logic Layer (`backend/` — Internal-Only Vercel Service):**
   - Stateless Express.js REST API (`/api/v1`) written in TypeScript, not directly exposed on public internet routes.
   - Validates all request inputs with **Zod**, verifies Supabase JWTs server-side, checks user `is_active` and `role` from PostgreSQL, enforces business state machines, and delegates atomic scheduling operations to PostgreSQL RPCs.
   - Holds `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server for controlled administrative and transactional operations after strict authorization checks.
3. **Data & Identity Layer (`supabase/` — Supabase PostgreSQL + Supabase Auth):**
   - Managed PostgreSQL database storing relational data, enforcing referential integrity, check constraints, GIST slot exclusion constraints, atomic PL/pgSQL RPC functions, and Row Level Security (RLS) policies.
   - Managed Supabase Auth handling password hashing, JWT issuance/refresh, and identity lifecycle.

---

## 2. High-Level System Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["Client Browser (Desktop / Tablet / Mobile)"]
        UI["Next.js App Router UI (Tailwind + shadcn/ui)"]
        SupaClient["Supabase Browser / SSR Auth Client"]
    end

    subgraph Vercel["Vercel Multi-Service Project"]
        NextSSR["frontend: Next.js App Router, Node.js Middleware & /api/v1 Proxy"]
        Express["backend (Internal Only via BACKEND_URL): Express.js REST API"]
        AuthMW["Auth & RBAC Middleware"]
        SlotSvc["Slot Availability Engine"]
        ApptSvc["Appointment & State Machine Service"]
    end

    subgraph Supabase["Supabase Cloud"]
        SupaAuth["Supabase Auth (GoTrue JWT)"]
        Postgres["PostgreSQL + RLS + btree_gist"]
        RPC["Atomic PL/pgSQL RPCs"]
    end

    UI --> NextSSR
    UI --> SupaClient
    SupaClient <-->|"Sign Up / Login / Refresh"| SupaAuth
    UI -->|"HTTPS REST + Bearer JWT"| Express
    Express --> AuthMW
    AuthMW -->|"Verify Token & Profile"| SupaAuth
    AuthMW -->|"Check Active Profile & Role"| Postgres
    AuthMW --> SlotSvc
    AuthMW --> ApptSvc
    SlotSvc -->|"Read Schedule, Exceptions & Bookings"| Postgres
    ApptSvc -->|"Call Transactional Functions"| RPC
    RPC -->|"ACID Insert/Update + GIST Exclusion"| Postgres
```

---

## 3. Frontend and Backend Communication Flow

```mermaid
sequenceDiagram
    actor User as Browser (Next.js)
    participant SupaAuth as Supabase Auth
    participant API as Express.js REST API
    participant DB as Supabase PostgreSQL

    User->>SupaAuth: signInWithPassword(email, password)
    SupaAuth-->>User: Session (access_token JWT + refresh_token)
    User->>API: GET /api/v1/auth/me (Authorization: Bearer JWT)
    API->>SupaAuth: auth.getUser(JWT)
    SupaAuth-->>API: Verified auth.user (id, email)
    API->>DB: SELECT role, is_active, full_name FROM profiles WHERE id = user.id
    DB-->>API: Profile record
    API-->>User: 200 OK { user profile + provider status }

    Note over User,DB: Subsequent protected actions carry Bearer JWT on every API call
    User->>API: POST /api/v1/appointments { providerId, serviceId, startAt }
    API->>API: Validate Zod schema + Verify JWT + Require role='customer'
    API->>DB: RPC create_appointment_atomic(...)
    DB-->>API: Created appointment JSON (or 23P01 conflict error)
    API-->>User: 201 Created (or 409 Conflict)
```

### Key Design Decisions in Frontend–Backend Communication
- **Why Express.js alongside Supabase instead of direct browser-to-Supabase DB queries?**
  1. Centralizes complex multi-step business validations (state-machine transitions, timezone slot generation, cancellation windows, admin moderation workflows) in one testable TypeScript API layer.
  2. Prevents leaking business rules or relying on client-side checks.
  3. Allows clean REST API contracts documented in OpenAPI-style specification (`api-documentation.md`) and deployed independently on Render.
- **Role of Supabase JS in Frontend vs Backend:**
  - Frontend uses `NEXT_PUBLIC_SUPABASE_ANON_KEY` **only** for authentication sessions (`signUp`, `signIn`, `signOut`, `getSession`).
  - Backend uses `SUPABASE_SERVICE_ROLE_KEY` **only after** verifying the user's JWT and enforcing application RBAC/ownership, AND can also instantiate per-request user-scoped clients so PostgreSQL RLS acts as a second safety net.

---

## 4. Database Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identity"
    PROFILES ||--o| SERVICE_PROVIDERS : "owns provider business"
    PROFILES ||--o{ APPOINTMENTS : "books as customer"
    PROFILES ||--o{ APPOINTMENT_STATUS_HISTORY : "changes status"
    PROFILES ||--o{ ACTIVITY_REPORTS : "submits report"
    SERVICE_PROVIDERS ||--o{ SERVICES : "offers"
    SERVICE_PROVIDERS ||--o{ PROVIDER_AVAILABILITY : "weekly schedule"
    SERVICE_PROVIDERS ||--o{ PROVIDER_AVAILABILITY_EXCEPTIONS : "date overrides"
    SERVICE_PROVIDERS ||--o{ APPOINTMENTS : "receives bookings"
    SERVICES ||--o{ APPOINTMENTS : "booked for"
    APPOINTMENTS ||--o{ APPOINTMENT_STATUS_HISTORY : "audit trail"
    APPOINTMENTS ||--o{ ACTIVITY_REPORTS : "reported in"

    PROFILES {
        uuid id PK
        text email UK
        text full_name
        text phone
        user_role role
        boolean is_active
        text timezone
    }

    SERVICE_PROVIDERS {
        uuid id PK
        uuid user_id FK
        text business_name
        text slug UK
        provider_category category
        provider_approval_status approval_status
        boolean auto_confirm_bookings
        text timezone
    }

    SERVICES {
        uuid id PK
        uuid provider_id FK
        text name
        integer duration_minutes
        integer buffer_minutes
        integer price_cents
        boolean is_active
    }

    PROVIDER_AVAILABILITY {
        uuid id PK
        uuid provider_id FK
        smallint day_of_week
        time start_time
        time end_time
        boolean is_available
    }

    PROVIDER_AVAILABILITY_EXCEPTIONS {
        uuid id PK
        uuid provider_id FK
        date exception_date
        boolean is_closed
        time start_time
        time end_time
    }

    APPOINTMENTS {
        uuid id PK
        uuid customer_id FK
        uuid provider_id FK
        uuid service_id FK
        date appointment_date
        timestamptz start_at
        timestamptz end_at
        timestamptz blocked_until
        appointment_status status
        integer price_cents_snapshot
        integer duration_minutes_snapshot
    }

    APPOINTMENT_STATUS_HISTORY {
        uuid id PK
        uuid appointment_id FK
        appointment_status previous_status
        appointment_status new_status
        uuid changed_by FK
        user_role changed_by_role
        text reason
    }

    ACTIVITY_REPORTS {
        uuid id PK
        uuid reporter_id FK
        report_target_type target_type
        uuid target_provider_id FK
        uuid target_appointment_id FK
        report_status status
        uuid resolved_by FK
    }
```

---

## 5. Authentication & Authorization Flow

```mermaid
flowchart TD
    Req["Incoming HTTP Request"] --> PublicCheck{"Public Route? (e.g. GET /providers)"}
    PublicCheck -- Yes --> RouteHandler["Execute Public Controller (Approved & Active Only)"]
    PublicCheck -- No --> ExtractToken["Extract Bearer JWT from Authorization Header"]
    ExtractToken --> TokenPresent{"Token Present?"}
    TokenPresent -- No --> Err401["401 UNAUTHORIZED"]
    TokenPresent -- Yes --> VerifyJWT["Verify JWT via Supabase Auth getUser(token)"]
    VerifyJWT --> TokenValid{"JWT Valid?"}
    TokenValid -- No --> Err401
    TokenValid -- Yes --> LoadProfile["Fetch Profile (role, is_active) from PostgreSQL"]
    LoadProfile --> ActiveCheck{"is_active == true?"}
    ActiveCheck -- No --> Err403Suspended["403 ACCOUNT_SUSPENDED"]
    ActiveCheck -- Yes --> RoleCheck{"Role matches Route Guard? (customer / provider / admin)"}
    RoleCheck -- No --> Err403Role["403 FORBIDDEN_ROLE"]
    RoleCheck -- Yes --> OwnershipCheck{"Resource Owned by User or Admin?"}
    OwnershipCheck -- No --> Err403Owner["403 FORBIDDEN_RESOURCE"]
    OwnershipCheck -- Yes --> RouteHandler2["Execute Protected Business Logic"]
```

### Next.js Route Protection
- Next.js `middleware.ts` checks Supabase SSR session cookies for `/dashboard/*`, `/provider/*`, and `/admin/*` routes, redirecting unauthenticated users to `/login`.
- Role-specific layouts also verify `GET /api/v1/auth/me` so customers cannot view `/provider` or `/admin` views, while backend API enforcement remains the authoritative security boundary.

---

## 6. Appointment Booking & Concurrency Workflow

This workflow guarantees **Business Rules #1, #2, #5, #6, #8, and #10**.

```mermaid
sequenceDiagram
    actor C1 as Customer A
    actor C2 as Customer B
    participant API as Express API
    participant RPC as PostgreSQL RPC (create_appointment_atomic)
    participant DB as appointments Table (GIST Exclusion)

    Note over C1,C2: Both click 10:00 AM slot simultaneously
    C1->>API: POST /api/v1/appointments (10:00 AM)
    C2->>API: POST /api/v1/appointments (10:00 AM)

    par Concurrent Execution
        API->>RPC: Call create_appointment_atomic(C1, provider, service, 10:00)
        API->>RPC: Call create_appointment_atomic(C2, provider, service, 10:00)
    end

    Note over RPC,DB: RPC acquires row lock on service_providers row (FOR UPDATE)
    RPC->>DB: 1. Validate provider approved & user active
    RPC->>DB: 2. Validate service active & belongs to provider
    RPC->>DB: 3. Validate start_at > now() (not in past)
    RPC->>DB: 4. Validate slot inside weekly schedule / date exceptions
    RPC->>DB: 5. INSERT INTO appointments (C1, [10:00, 10:30))
    DB-->>RPC: Commit C1 succeeds (GIST index records active range)
    RPC-->>API: Success { status: 'pending' | 'confirmed' }
    API-->>C1: 201 Created

    Note over RPC,DB: C2's transaction resumes after lock release
    RPC->>DB: Check / Attempt INSERT INTO appointments (C2, [10:00, 10:30))
    DB-->>RPC: Conflict detected (overlap check / 23P01 exclusion_violation)
    RPC-->>API: Raise P0001 SLOT_CONFLICT
    API-->>C2: 409 Conflict { code: "SLOT_CONFLICT", message: "Time slot is no longer available" }
```

### Slot Computation Algorithm (`GET /api/v1/providers/:id/slots`)
1. Validate `serviceId` belongs to `providerId` and both `service.is_active = true` and `provider.approval_status = 'approved'`.
2. Parse requested calendar `date` (`YYYY-MM-DD`) in `provider.timezone`. Reject dates earlier than today in provider timezone.
3. Check `provider_availability_exceptions` for `exception_date = date`:
   - If `is_closed = true`, return `[]` (no slots).
   - If custom hours exist (`is_closed = false`), use `(start_time, end_time)` as the working window.
   - Otherwise, load active rows from `provider_availability` for `day_of_week`.
4. Generate candidate slots stepping by `slot_step` (e.g., `15` minutes or `duration_minutes` — configurable, using `duration_minutes` or clean interval grid where `[slot_start, slot_start + duration + buffer)` fits completely within the working window).
   - *Design choice:* Stepping by **15-minute increments** (or service duration when divisible) — wait: for predictable consumer UX across variable service durations (30m, 45m, 60m), QueueLess steps candidate start times by **15 minutes** (or `duration_minutes` if `>= 15`? Actually, stepping by `duration_minutes` ensures clean non-fragmented calendars for small businesses, while checking full `[start_at, start_at + duration + buffer)` against existing `blocked_until` ranges!). Let's standardize on stepping by **`duration_minutes` aligned to working window start** (with fallback check against all existing `blocked_until` intervals), which prevents awkward 15-minute unbookable gaps for small clinics/salons while still supporting variable durations cleanly!
5. Filter out any candidate slot where `slot_start <= now()` (plus minimum lead-time e.g. 15 minutes buffer from now so someone cannot book 1 second before).
6. Filter out any candidate slot whose `[slot_start, slot_start + duration + buffer)` overlaps (`&&`) any existing appointment for that provider with `status IN ('pending', 'confirmed', 'in_progress')`.
7. Return available slots in ISO-8601 UTC (`startAt`, `endAt`) plus formatted local time label in `provider.timezone`.

---

## 7. API Request & Response Flow

```mermaid
flowchart LR
    Req["HTTP Request"] --> CORS["CORS & Helmet Security Headers"]
    CORS --> RateLimit["Rate Limiter (Auth / Booking / General)"]
    RateLimit --> ReqID["Attach Request ID & Logger"]
    ReqID --> Auth["Auth & Role Middleware"]
    Auth --> Zod["Zod Request Schema Validator"]
    Zod --> Controller["Express Controller"]
    Controller --> Service["Domain Service / RPC Caller"]
    Service --> DB[("Supabase PostgreSQL")]
    DB --> Service
    Service --> Resp["2xx JSON Envelope { success: true, data, meta }"]
    Zod -.->|"Validation Error"| ErrMW["Centralized Error Handler"]
    Auth -.->|"401 / 403"| ErrMW
    Service -.->|"404 / 409 / 422 / 500"| ErrMW
    ErrMW --> ErrResp["JSON Error Envelope { success: false, error: { code, message, details, requestId } }"]
```

---

## 8. Error Handling & Security Flow

```mermaid
flowchart TD
    Throw["Error Thrown in Middleware / Controller / DB"] --> Classify{"Error Type?"}
    Classify -->|"ZodError"| E400["400 VALIDATION_ERROR (Field-level issues)"]
    Classify -->|"Auth / JWT Error"| E401["401 UNAUTHORIZED (No internal token details)"]
    Classify -->|"RBAC / Suspended"| E403["403 FORBIDDEN"]
    Classify -->|"Missing Record"| E404["404 NOT_FOUND"]
    Classify -->|"PG 23P01 / SLOT_CONFLICT"| E409["409 SLOT_CONFLICT (Prompt user to pick another slot)"]
    Classify -->|"Invalid State Transition"| E422["422 UNPROCESSABLE_ENTITY"]
    Classify -->|"Rate Limit Exceeded"| E429["429 TOO_MANY_REQUESTS"]
    Classify -->|"Unhandled Exception"| LogInternal["Log Full Stack + RequestID Server-Side"]
    LogInternal --> E500["500 INTERNAL_ERROR (Sanitized generic message to client)"]
```

### Security Invariants Across Layers
1. **No Raw SQL Errors to Client:** PostgreSQL constraint codes (`23505`, `23P01`, `P0001`) are mapped cleanly to domain error codes (`CONFLICT`, `SLOT_CONFLICT`, `VALIDATION_ERROR`).
2. **Fail-Closed Defaults:** If JWT verification, profile lookup, or role checking fails for any reason, access is denied.
3. **Frontend Never Trusts Client State Alone:** Even if a user tampers with React state or browser storage to render an admin screen, every API endpoint independently verifies identity, role, and ownership.
