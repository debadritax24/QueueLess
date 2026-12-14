# Security Architecture & Data Protection — QueueLess

## 1. Threat Model & Core Principles

QueueLess handles personal contact information (PII), business schedules, and transactional reservations across three distinct privilege levels (`customer`, `provider`, `admin`). Our security model follows **defense in depth**:

1. **Zero Secret Exposure:** `SUPABASE_SERVICE_ROLE_KEY` exists strictly in backend environment variables (Vercel `backend` service / local `.env`) and is never bundled into `frontend/` Next.js client code or `NEXT_PUBLIC_*` variables. `frontend/next.config.ts`, `frontend/src/middleware.ts`, and `frontend/src/lib/supabase/client.ts` actively block `sb_secret_` keys from ever being exposed publicly.
2. **Authoritative Backend Enforcement:** Frontend route guards improve UX, but all authentication, RBAC, ownership checks, input validation, and state transitions are enforced server-side in Express and PostgreSQL.
3. **Database Row Level Security (RLS):** Even if an operation accesses PostgreSQL through a user-scoped client, RLS ensures rows are readable/writable only by authorized actors.
4. **Least Privilege & Fail-Closed Design:** Missing tokens, malformed inputs, suspended accounts, or ambiguous roles immediately fail with `401`/`403`.

---

## 2. Authentication (Supabase Auth + JWT Verification)

- **Identity Provider:** Supabase Auth manages user credentials (bcrypt/Argon2 password hashing), JWT issuance, and refresh token rotation.
- **Session Handling in Next.js:** Uses `@supabase/ssr` with HTTP-only/secure cookie management in Next.js middleware and browser sessions.
- **Backend Verification:**
  1. Client sends `Authorization: Bearer <access_token>` on protected requests.
  2. Express `authenticate` middleware validates the token using `supabaseAdmin.auth.getUser(token)` (verifying signature, expiration, and revocation).
  3. Express then queries `public.profiles` for `(id, role, is_active)` using the verified `user.id`.
  4. **Why query `profiles` instead of trusting JWT `user_metadata`?** Because JWTs can remain valid briefly after a user is suspended or a role changes, and `user_metadata` can be user-editable unless locked down. Reading `profiles` ensures immediate suspension enforcement (`is_active = false` -> `403 ACCOUNT_SUSPENDED`) and tamper-proof role resolution.

---

## 3. Role-Based Access Control (RBAC) & Privilege Escalation Prevention

### Self-Registration Safeguard
- Public signup accepts only `customer` or `provider`.
- The PostgreSQL `handle_new_user()` trigger on `auth.users` checks `NEW.raw_user_meta_data ->> 'role'`:
  - If `'provider'`, sets `profiles.role = 'provider'`.
  - Otherwise (including attempts to pass `'admin'`), forces `profiles.role = 'customer'`.
- Admin accounts can only be promoted via privileged SQL/Supabase Admin operations.

### Access Control Matrix

| Resource / Action | Anonymous | Customer | Provider | Admin |
|---|---|---|---|---|
| Browse approved providers & active services | Read | Read | Read | Read |
| Check open appointment slots | Read | Read | Read | Read |
| Update own `profiles` (`full_name`, `phone`, `timezone`) | Deny | Own only | Own only | Own only |
| Book appointment (`POST /appointments`) | Deny | Own `customer_id` | Deny | Deny |
| View appointment & status history | Deny | Own bookings | Own provider bookings | All |
| Reschedule / Cancel as customer | Deny | Own `pending`/`confirmed` | Deny | Force-cancel (`admin`) |
| CRUD Services & Availability | Deny | Deny | Own `provider_id` | Read |
| Accept / Reject / Complete / No-Show | Deny | Deny | Own `provider_id` | Deny (Cancel only) |
| Approve / Reject / Suspend Provider | Deny | Deny | Deny | All |
| Suspend / Activate Customer | Deny | Deny | Deny | All |
| Submit Activity Report | Deny | Yes | Yes | Yes |
| Triage / Resolve Activity Reports | Deny | Deny | Deny | All |

---

## 4. PostgreSQL Row Level Security (RLS) Policies

RLS is enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on all 8 public tables:

| Table | `SELECT` Policy | `INSERT` Policy | `UPDATE` Policy | `DELETE` Policy |
|---|---|---|---|---|
| `profiles` | Own row (`auth.uid() = id`) OR `is_admin()` | Trigger only (no direct client insert) | Own row (with trigger preventing self-change of `role`/`is_active`) OR `is_admin()` | Admin / cascade only |
| `service_providers` | Public if `approval_status = 'approved'`; OR owner (`auth.uid() = user_id`); OR `is_admin()` | Authenticated `provider` (`auth.uid() = user_id`) | Owner (`auth.uid() = user_id`, excluding `approval_status`) OR `is_admin()` | Admin only |
| `services` | Public if `is_active = true` and parent provider is `approved`; OR owning provider; OR `is_admin()` | Owning provider | Owning provider | Owning provider (when unreferenced) |
| `provider_availability` | Public if parent provider is `approved`; OR owning provider; OR `is_admin()` | Owning provider | Owning provider | Owning provider |
| `provider_availability_exceptions` | Public if parent provider is `approved`; OR owning provider; OR `is_admin()` | Owning provider | Owning provider | Owning provider |
| `appointments` | `customer_id = auth.uid()` OR owning provider (`provider_id` belongs to `auth.uid()`) OR `is_admin()` | Strictly via `create_appointment_atomic` RPC / service role after validation | Strictly via atomic RPC / validated backend service | Denied (audit preservation) |
| `appointment_status_history` | Users who can view parent appointment (`customer`, owning `provider`, `admin`) | Append-only via backend / RPC | **Denied (Immutable)** | **Denied (Immutable)** |
| `activity_reports` | `reporter_id = auth.uid()` OR `is_admin()` | Authenticated active user (`reporter_id = auth.uid()`) | `is_admin()` only | Denied |

Helper SQL function `public.is_admin()` runs as `SECURITY DEFINER` with `SET search_path = public` checking `EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true)` to avoid recursive RLS evaluation on `profiles`.

---

## 5. API & Transport Hardening

1. **HTTP Security Headers:** `helmet()` middleware configured on Express (disables `X-Powered-By`, sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, HSTS in production).
2. **Strict CORS:** Only `process.env.FRONTEND_ORIGIN` (Vercel production domain + localhost in dev) is permitted with allowed methods and headers.
3. **Rate Limiting (`express-rate-limit`):**
   - General API limiter (e.g., 100 requests / minute / IP).
   - Stricter booking & reporting write limiter (e.g., 20 booking mutations / 10 minutes / IP+User) to mitigate slot-hoarding bots and spam.
4. **Input Validation & Injection Protection:**
   - Every body, query, and path param parsed with **Zod** (rejecting unknown keys where appropriate and validating UUIDs, ISO timestamps, integer bounds, and string lengths).
   - Parameterized queries / Supabase JS / bound PL/pgSQL RPC parameters prevent SQL injection.
   - React auto-escaping + server-side text sanitization prevents stored XSS in notes/descriptions.
5. **Sensitive Data & Error Sanitization:**
   - Responses never return password hashes, raw JWT secrets, or stack traces in production (`NODE_ENV === 'production'`).
   - Request logs redact `Authorization` headers and secrets.

---

## 6. Environment Variable Governance

| Variable | Scope | Secret? | Rules |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Frontend | No | Safe public project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend | No | Public anon key governed by RLS |
| `NEXT_PUBLIC_API_URL` | Frontend | No | Express API base URL (read from root `.env` locally, `next.config.ts` filters strictly `NEXT_PUBLIC_*`) |
| `SUPABASE_URL` | Backend | No | Project URL |
| `SUPABASE_ANON_KEY` | Backend | No | Used for user-scoped client operations |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | **YES** | Bypasses RLS; strictly restricted to Vercel `backend` service env vars and local `.env` (gitignored) |
| `FRONTEND_ORIGIN` | Backend | No | Exact CORS origin allowlist (plus Vercel deployment origins) |
| `NEXT_PUBLIC_SITE_URL` | Frontend | No | Canonical public origin for auth email/magic-link callbacks |
