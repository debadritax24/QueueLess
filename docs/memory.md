# Project Memory — QueueLess

> Persistent session memory tracking user decisions, architectural invariants, current progress, and next steps. **Updated at the end of every development session.**

---

## 1. User Preferences & Locked Decisions

- **Workflow Approach:** Documentation and architecture first, followed by full-stack monorepo implementation and editorial frontend refinement (`2026-11-27`).
- **Repository Layout (Monorepo):**
  - Root (`/`): `README.md`, `package.json`, `.env`, `.env.example`, `.gitignore`.
  - `/docs`: All project documentation (`problem-statement.md`, `problemstatement.md`, `requirements.md`, `architecture.md`, `database-design.md`, `api-documentation.md`, `user-flows.md`, `security.md`, `testing.md`, `development-log.md`, `memory.md`).
  - `/frontend`: Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui + Radix primitives (`Fraunces` + `Plus Jakarta Sans`, `#F7F8F6` / `#234B38` / `#DDE8DF` design system) — target deployment on **Vercel**.
  - `/backend`: Node.js + Express.js + TypeScript REST API (`/api/v1`) — target deployment on **Render**.
  - `/supabase`: SQL migrations (`001_initial_schema.sql`, `002_rls_policies.sql`, `003_atomic_rpcs.sql`), `combined_schema.sql`, `seed.sql`, and setup `README.md`.
- **Frontend API Config:** `frontend/src/lib/api.ts` reads `NEXT_PUBLIC_API_URL` (with `NEXT_PUBLIC_API_BASE_URL` fallback). Root `.env` holds all variables in one place; `frontend/next.config.ts` forwards only `NEXT_PUBLIC_*` keys while `backend/src/config/env.ts` reads root `.env` + `process.env`.
- **Dependencies:** Managed via **npm workspaces** (`"workspaces": ["frontend", "backend"]` in root `package.json`), producing a single root `/node_modules` directory.
- **Supabase Configuration:** Complete SQL migrations, RLS policies, atomic RPCs, and root `.env.example` / `.env` templates are generated; user supplies real Supabase URL & keys in root `.env`.
- **Session Hygiene:** Keep `memory.md` updated after every session with progress, decisions, and next steps.

---

## 2. Environment & Workspace Snapshot

- **Workspace Path:** `/home/debdritax24/Documents/QueueLess`
- **Git Branch / Remote:** `main` -> `https://github.com/debadritax24/QueueLess.git`
- **Local Tooling Detected:** Node `v26.13.1`, npm `11.20.0`, git `2.56.0`, `gh` CLI available.

---

## 3. Canonical Architecture & Schema Contracts

- **Roles:** `customer`, `provider`, `admin` (`user_role` enum in `public.profiles`). Public signup only permits `customer` or `provider`; `handle_new_user()` trigger blocks self-assigned `admin`.
- **Database Tables (8):**
  1. `profiles`
  2. `service_providers` (`approval_status`: `pending | approved | rejected | suspended`, `auto_confirm_bookings` default `false`)
  3. `services` (`duration_minutes`, `buffer_minutes`, `price_cents`, `is_active`)
  4. `provider_availability` (weekly recurring shifts by `day_of_week` 0–6; trigger rejects overlapping active shifts)
  5. `provider_availability_exceptions` (per-date closures or custom hours)
  6. `appointments` (`blocked_until = end_at + buffer`, price/duration snapshots, partial GIST exclusion constraint `excl_appointments_no_provider_overlap` on `(provider_id, tstzrange(start_at, blocked_until, '[)')) WHERE (status IN ('pending', 'confirmed', 'in_progress'))`)
  7. `appointment_status_history` (immutable audit trail with `metadata jsonb`)
  8. `activity_reports` (customer/provider reports moderated by admin)
- **Atomic RPCs:** `create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`
- **API Base Prefix:** `/api/v1` (standard `{ success, data, meta }` / `{ success: false, error: { code, message, details, requestId } }` envelopes).
- **Security Invariant:** `SUPABASE_SERVICE_ROLE_KEY` stays strictly in `backend/.env` (never in `frontend/`).

---

## 4. Current Project State

| Component | Status | Verification |
|---|---|---|
| Documentation (10 required `.md` files + `memory.md`) | **Complete** | Updated through Session 6 (2026-12-10) |
| `/supabase` SQL migrations (`001`–`003`) & `seed.sql` | **Pushed & Verified** | Applied to `db.otfwwucagpnciokvexkz.supabase.co` via `npm run db:push`; all 8 tables & 3 RPCs verified |
| `/backend` Express TypeScript API & tests | **Complete** | `tsc --noEmit`, `tsc` build, and `11/11` Vitest tests passed |
| `/frontend` Design System, Landing Page & Dashboards | **Complete** | `tsc --noEmit`, ESLint (`0` errors), `next build` (`24/24` pages) passed |
| Live Supabase `.env` wiring | **Partial** | `SUPABASE_URL`, `NEXT_PUBLIC_*`, and `DATABASE_URL` configured; `SUPABASE_SERVICE_ROLE_KEY` still needs Secret key (`sb_secret_...` / `service_role`) before `npm run seed` |

---

## 5. Session Log

### Session 1 — 2026-11-27
- Analyzed problem statement and clarified execution workflow, Supabase setup, and monorepo structure.
- Authored all 10 required specification/architecture docs and initialized `memory.md`.

### Session 2 — 2026-11-27
- Created `/supabase` migrations/RLS/RPCs, `/backend` Express REST API + Vitest suite (`11/11` passing), and initial `/frontend` multi-role dashboards.

### Session 3 — 2026-11-27
- **Completed:**
  - Elevated `/frontend` design system to QueueLess editorial forest-green palette (`#F7F8F6`, `#234B38`, `#DDE8DF`, `#19231D`, `#737D76`, `#E7EAE6`, `#EEF1ED`) with `Fraunces` + `Plus Jakarta Sans`.
  - Installed `@radix-ui/react-dropdown-menu` and added `DropdownMenu`, `FormField`, `DiscoverySearchBar`, and custom geometric `BrandLogo`.
  - Refactored landing page into clean modular sections (`HeroSection` with Zod search & interactive slot preview, `CategoriesSection` with 8 categories, `FeaturedProvidersSection` with centralized `MOCK_FEATURED_PROVIDERS` fallback, `HowItWorksSection`, `BenefitsSection`, `ProviderCtaSection`, `Navbar`, and `Footer`).
  - Wired `/explore`, `/providers/[slug]`, `/register?role=provider`, plus `/about`, `/contact`, `/privacy`, `/terms` with zero dead links.
  - Added `.eslintrc.json` and verified `npm run typecheck`, `npm run lint`, `npm run build` (`24/24` pages), and 9-route HTTP `200` check.
  - Added root `package.json` convenience scripts (`dev` starting both backend `:4000` and frontend `:3000`, `dev:frontend`, `dev:backend`, `build`, `typecheck`, `lint`, `test`, `seed`) and verified `npm run dev` boots both servers cleanly (`HTTP 200`).
  - Installed `motion` and integrated React Bits `ScrollExpand` and `FlipCard` across `/`, `/explore`, and `/about` (`CategoriesSection`, `FeaturedProvidersSection`, `HowItWorksSection`, `BenefitsSection`, `ProviderCtaSection`, plus `/public/images/*.svg` local visuals).
  - Updated `Footer` (`src/components/navigation/footer.tsx`) to the atmospheric horizon-to-wave CTA footer design (`"Bring clarity, structure, and calm to your schedule"` + `"Start your schedule"` pill + `Product` / `Company` / `Legal` columns) and verified `typecheck`, `lint` (`0` errors), `next build` (`24/24` pages), and 9-route HTTP `200` smoke check.
  - Consolidated into a single root `.env` (with strict `NEXT_PUBLIC_*` forwarding in `frontend/next.config.ts` and root `.env` loading in `backend/src/config/env.ts`) and unified dependencies into one root `node_modules` via npm workspaces (`npm run typecheck`, `npm run lint`, `npm test` `11/11`, and `npm run build` all passing).
  - Moved all documentation files into `/docs/` (`README.md` kept at root with `./docs/` links) and generated `supabase/combined_schema.sql`.
  - Saved `DATABASE_URL` (URL-encoded `@`) in root `.env`, added `pg` + `backend/src/scripts/pushSchema.ts` (`npm run db:push`), and successfully pushed migrations `001`–`003` to `db.otfwwucagpnciokvexkz.supabase.co` (all 8 tables and 3 atomic RPCs verified).
  - Remaining action: replace `SUPABASE_SERVICE_ROLE_KEY` in `.env` with the project's Secret / `service_role` key (`sb_secret_...`), then run `npm run seed`.
- **Honest Limitations / Pending:**
  - Headless Chromium/Playwright visual browser screenshot inspection was not run (no Chrome/Chromium binary installed in environment; Firefox is installed without Playwright browser automation setup). Visual inspection in your local browser at `http://localhost:3000` is recommended.
  - Real bookings, auth persistence, and live provider data require configuring `backend/.env` and `frontend/.env.local` with Supabase project keys.

### Session 4 — 2026-12-10
- **Completed:**
  - Added `contentAlwaysVisible` mode to `ScrollExpand.tsx` / `ScrollExpand.css` and placed `HeroSection` directly inside the expanding green box, removing the standalone middle `ScrollShowcaseSection` gap.
  - Unified all landing sections (`HeroSection`, `CategoriesSection`, `FeaturedProvidersSection`, `HowItWorksSection`, `BenefitsSection`, `ProviderCtaSection`) inside a single rounded `#193B2A` green container (`rounded-[28px]`) with high-contrast white/sage typography and `FlipCard` surfaces flowing into the atmospheric CTA `Footer`.
  - Verified `npm run typecheck`, `npm run lint` (`0` errors), `npm run build` (`24/24` pages), and HTTP `200` smoke check across `/`, `/explore`, and `/about`.

### Session 5 — 2026-12-10
- **Completed:**
  - Redesigned the UI into the dark obsidian-emerald theme (`#060807` canvas, `#0D120F` cards, `#103828`/`#A7F3D0`/`#34D399` emerald accents, `Plus Jakarta Sans`, scroll-choreographed navbar & bottom-right quick-search/back-to-top floating controls, 4-column footer with `"QueueLess"` watermark).
  - Replaced legacy landing sections with `HeroSection`, `FeatureShowcaseSection`, `ArchitectureLayersSection`, `EcosystemHubSection`, `SocialProofSection`, and `PricingFaqSection` while preserving full booking/search/role workflows.
  - Aligned inner pages (`/explore`, `/providers/[slug]`, `/login`, `/register`, `/about`, `/contact`, `/privacy`, `/terms`), portal navs/components, alert banners, and native `<select>` elements across `dashboard/`, `provider/`, and `admin/` to dark obsidian-emerald styles.
  - Removed the 5 unused legacy landing files (`categories-section.tsx`, `featured-providers-section.tsx`, `how-it-works-section.tsx`, `benefits-section.tsx`, `provider-cta-section.tsx`).
  - Diagnosed `"its not opeing"` on `localhost:3000`: stale/external processes bound to ports `3000` and `4000` caused backend startup to crash (`EADDRINUSE :::4000`) and `next dev` to fall back to port `3001`.
- **Verification:**
  - `npm run typecheck` (`backend` + `frontend` `tsc --noEmit`): passed (`0` errors).
  - `npm run lint` (`next lint`): passed (`0` warnings/errors).
  - `npm test` (`vitest run`): passed (`11/11` tests across `tests/slots.test.ts` and `tests/api.integration.test.ts`).
  - `npm run build` (`backend` `tsc` + `next build`): passed (`24/24` routes built).
  - Production HTTP check (`127.0.0.1:4010` + `next start -p 3010`): `HTTP 200` (`0` error hits) across `/`, `/explore`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/providers/harbor-care-dental`, expected `HTTP 307` middleware redirects on `/dashboard/appointments`, `/provider`, `/admin`, and `HTTP 200` on `/api/v1/health`.
- **Honest Limitations / Pending:**
  - No Chromium binary is installed in this environment, so visual pixel/scroll inspection in a live browser (`http://localhost:3000`) must be verified manually after freeing ports `3000`/`4000` and running `npm run dev`.
  - `.env` still has a publishable placeholder in `SUPABASE_SERVICE_ROLE_KEY`; replace it with the Supabase Secret / `service_role` key before running `npm run seed`.

### Session 6 — 2026-12-10
- **Completed:**
  - Converted QueueLess to a clean white default background (`#FFFFFF`) across `globals.css`, `tailwind.config.ts`, `layout.tsx`, UI primitives, navigation/footer, all 6 landing sections, public/auth/discovery pages, and portal dashboards.
  - Localized the entire platform for India: `INR ₹` formatting (`en-IN`), IST (`Asia/Kolkata`) defaults across frontend, Express Zod schemas, and additive migration `supabase/migrations/004_india_defaults.sql`, plus Indian cities/providers/names across `mock-providers.ts`, landing copy, and `backend/src/scripts/seed.ts`.
  - Ran `npx --yes shadcn@latest add @reactbits-pro/hero-51 --yes` cleanly: halted with `Unknown registry "@reactbits-pro"` because React Bits Pro requires `@reactbits-pro` registry configuration in `frontend/components.json` and a `REACTBITS_LICENSE_KEY` Bearer token.
- **Verification:**
  - `npm run typecheck`, `npm run lint` (`0` warnings/errors), `npm test` (`11/11` Vitest), `npm run build` (`24/24` routes), and production HTTP smoke test (`HTTP 200` on 9 public routes including `/providers/indiranagar-dental-studio`, `HTTP 307` on 3 protected routes, `HTTP 200` on `/api/v1/health`) all passed.
- **Pending User Input:**
  - Provide `REACTBITS_LICENSE_KEY` (or run `npx react-bits-pro init` in `frontend/`) to install `@reactbits-pro/hero-51`, or confirm building an original open-source React split perspective hero.
  - Run `npm run db:push` against Supabase when ready to apply `004_india_defaults.sql` (`INR` / `Asia/Kolkata` DB column defaults).
