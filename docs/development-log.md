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

---

## Entry 2 — 2026-11-27: Full-Stack Implementation (`/supabase`, `/backend`, `/frontend`)

### Activities Completed
- **Database & Security (`/supabase`):**
  - Authored `001_initial_schema.sql` (extensions `pgcrypto` + `btree_gist`, 6 custom enums, 8 normalized tables, `excl_appointments_no_provider_overlap` partial exclusion constraint, indexes, `handle_new_user` signup role guard, and privilege escalation triggers).
  - Authored `002_rls_policies.sql` (RLS enabled across all 8 tables, `is_admin()` and `my_provider_id()` helpers, immutable `appointment_status_history` enforcement).
  - Authored `003_atomic_rpcs.sql` (`assert_slot_within_provider_availability`, `create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`).
- **Backend REST API (`/backend`):**
  - Built modular Express + TypeScript `/api/v1` API with Zod validation (`validateBody`, `validateQuery`, `validateParams`), Helmet, CORS allowlist, rate limiting, request ID logging, and uniform error mapping (`mapDatabaseError`).
  - Implemented `DataStore` abstraction with both `SupabaseDataStore` (production/dev) and `InMemoryDataStore` (deterministic isolated test store).
  - Implemented Luxon timezone-aware slot computation (`src/utils/slots.ts`) and state transition validator (`src/utils/stateMachine.ts`).
  - Added `src/scripts/seed.ts` for one-command Supabase demo user & catalog seeding.
  - Verified with `tsc --noEmit`, `tsc` build, and `11/11` passing Vitest + Supertest tests (including 10-way concurrent booking race test).
- **Frontend Web App (`/frontend`):**
  - Built Next.js 15 App Router + TypeScript + Tailwind CSS + Radix-backed UI primitives (`src/components/ui/*`).
  - Implemented Supabase SSR session middleware (`src/middleware.ts`), `AuthProvider`, `RoleGuard`, `Navbar`, and interactive `AppointmentCalendar`.
  - Built Public Marketplace (`/`, `/explore`, `/providers/[slug]`), Auth pages (`/login`, `/register`), Customer Portal (`/dashboard/appointments`, `/dashboard/profile`), Provider Studio (`/provider`, `/provider/services`, `/provider/availability`, `/provider/appointments`, `/provider/settings`), and Admin Console (`/admin`, `/admin/providers`, `/admin/users`, `/admin/appointments`, `/admin/reports`).
  - Verified with `tsc --noEmit` and `next build` (`20/20` pages + middleware compiled cleanly).

### Challenges Solved
1. **Zod `validateQuery` Type Inference with `.default()` / `.transform()`:** Updated middleware generic signature to `ZodType<T, ZodTypeDef, unknown>` so transformed query schemas compile cleanly under strict TypeScript.
2. **Unconfigured Supabase Build Safety:** Made browser client and Next.js middleware degrade gracefully when `.env.local` still contains template values so builds and static exploration work prior to credential wiring.

---

## Entry 3 — 2026-11-27: QueueLess Design System & Editorial Landing Experience

### Activities Completed
- **Design System & Typography (`/frontend/src/app/globals.css`, `tailwind.config.ts`, `layout.tsx`):**
  - Applied QueueLess forest-green & neutral design palette (`#F7F8F6` background, `#FFFFFF` surface, `#234B38` primary, `#193B2A` hover, `#DDE8DF` soft sage, `#19231D` foreground, `#737D76` secondary text, `#E7EAE6` hairline borders, `#EEF1ED` muted surface).
  - Configured `Fraunces` (display/section serif) + `Plus Jakarta Sans` (body/UI sans-serif) via `next/font/google`, typography scale utilities, and `prefers-reduced-motion` support.
  - Added reusable `DropdownMenu` (`@radix-ui/react-dropdown-menu`), `FormField`, `DiscoverySearchBar`, and custom geometric `BrandLogo` mark.
- **Modular Landing Architecture & Data Separation:**
  - Created centralized constants (`src/lib/constants.ts`), Zod search schema (`src/lib/validations/search.ts`), and separated showcase data (`src/data/mock-providers.ts`).
  - Built sticky responsive `Navbar`, `HeroSection` (search + interactive slot preview card), `CategoriesSection` (8 categories with Lucide icons), `FeaturedProvidersSection` (live API with explicit mock showcase fallback), `HowItWorksSection` (3-step editorial grid), `BenefitsSection`, `ProviderCtaSection`, and multi-column `Footer`.
  - Updated `src/lib/api.ts` to check `NEXT_PUBLIC_API_URL` (falling back to `NEXT_PUBLIC_API_BASE_URL`), updated `/explore`, `/providers/[slug]`, and `/register?role=provider`, and added `/about`, `/contact`, `/privacy`, and `/terms` so zero links are dead.
- **Verification:**
  - `npm run typecheck`, `npm run lint` (`0` warnings/errors), and `npm run build` (`24/24` pages) all succeeded.
  - Smoke-tested `next start` over HTTP across 9 public/auth/info routes (`HTTP 200` on all 9).

---

## Entry 4 — 2026-11-27: React Bits Motion Integration (`ScrollExpand`, `FlipCard`) & Atmospheric CTA Footer

### Activities Completed
- **Dependencies & Assets:** Installed `motion` in `/frontend` and added local geometric botanical/calendar stage SVGs (`/public/images/queueless-expand-hero.svg`, `/public/images/queueless-about-stage.svg`).
- **React Bits Components (Strict TypeScript + CSS):**
  - Integrated `ScrollExpand` (`src/components/react-bits/ScrollExpand.tsx` + `ScrollExpand.css`) supporting both `useWindowScroll` and container scrolling, `prefers-reduced-motion` safety, and QueueLess display typography.
  - Integrated `FlipCard` (`src/components/react-bits/FlipCard.tsx` + `FlipCard.css`) using `motion/react` with fluid grid width (`fullWidth` prop), interactive child-link preservation (`closest('a, button, ...')`), keyboard support, and QueueLess light/forest themes.
- **Site-Wide & Section Integration:**
  - Landing page (`/`): Added `ScrollShowcaseSection` (`ScrollExpand` with `useWindowScroll`), plus interactive `FlipCard` tiles across `CategoriesSection`, `FeaturedProvidersSection`, `HowItWorksSection`, `BenefitsSection`, and `ProviderCtaSection`.
  - Secondary pages: Integrated `ScrollExpand` + `FlipCard` on `/about` and `/explore` (provider/service cards + compact container-mode onboarding stage).
- **Atmospheric CTA Footer (`src/components/navigation/footer.tsx`):**
  - Replaced standard footer on public routes with a warm sunlit-to-sage horizon gradient flowing through layered translucent SVG waves into pure white, paired with centered serif CTA (`"Bring clarity, structure, and calm to your schedule"` + `"Start your schedule"` pill) and a clean 3-column right-aligned directory (`Product`, `Company`, `Legal`).
- **Verification:** `npm run typecheck`, `npm run lint` (`0` errors), `npm run build` (`24/24` pages), and 9-route `next start` HTTP `200` check all succeeded.

---

## Entry 5 — 2026-11-27: Unified Root `.env` & Single `node_modules` (npm Workspaces)

### Activities Completed
- **Unified Root Environment Config:**
  - Created root `.env.example` and `.env` (gitignored) consolidating backend and `NEXT_PUBLIC_*` frontend variables into one file; removed redundant `backend/.env.example` and `frontend/.env.example`.
  - Updated `backend/src/config/env.ts` and `backend/src/lib/supabase.ts` to read root `.env` cleanly (and fall back gracefully when placeholder credentials are still present).
  - Updated `frontend/next.config.ts` to load root `../.env` and explicitly whitelist **only** `NEXT_PUBLIC_*` keys into Next.js `env`, keeping `SUPABASE_SERVICE_ROLE_KEY` isolated from browser bundles.
- **Single Root `node_modules` via npm Workspaces:**
  - Added `"workspaces": ["frontend", "backend"]` and workspace-targeted scripts to root `package.json`.
  - Removed nested `backend/node_modules`, `frontend/node_modules`, and workspace lockfiles, then ran `npm install` at root (`564` hoisted packages in a single `/node_modules`).
- **Verification:** Confirmed zero nested `node_modules` exist and passed `npm run typecheck`, `npm run lint`, `npm test` (`11/11` passing), and `npm run build` (`backend` + `frontend` `24/24` pages).

---

## Entry 6 — 2026-11-27: Documentation Directory Organization (`docs/`) & Combined Schema Artifact

### Activities Completed
- Moved all project documentation markdown files (`problem-statement.md`, `problemstatement.md`, `requirements.md`, `architecture.md`, `database-design.md`, `api-documentation.md`, `user-flows.md`, `security.md`, `testing.md`, `development-log.md`, `memory.md`) into `/docs/` while keeping `README.md` at repository root with updated `./docs/...` links.
- Generated `supabase/combined_schema.sql` combining migrations `001`–`003` for single-paste execution in the Supabase Dashboard SQL Editor.
- Audited `.env` readiness for pushing schema to Supabase: identified missing `DATABASE_URL` / Supabase CLI access token (required for DDL execution) and noted that `SUPABASE_SERVICE_ROLE_KEY` needs the project's Secret / `service_role` key rather than the publishable key.

---

## Entry 7 — 2026-11-27: Live Supabase Schema Migration Push (`npm run db:push`)

### Activities Completed
- Added `backend/src/scripts/pushSchema.ts` (`npm run db:push`) powered by `pg` with SSL support and safe URI parsing for passwords containing special characters (`@`).
- Stored `DATABASE_URL` in root `.env` (and documented template in `.env.example`).
- Executed `npm run db:push` against `db.otfwwucagpnciokvexkz.supabase.co`, applying `001_initial_schema.sql`, `002_rls_policies.sql`, and `003_atomic_rpcs.sql`.
- Verified live creation of all 8 public tables (`activity_reports`, `appointment_status_history`, `appointments`, `profiles`, `provider_availability`, `provider_availability_exceptions`, `service_providers`, `services`) and all 3 atomic RPCs (`create_appointment_atomic`, `reschedule_appointment_atomic`, `transition_appointment_status_atomic`).
- Re-verified `npm run typecheck`, `npm run lint`, `npm test` (`11/11` passing), and `npm run build` (`backend` + `frontend` `24/24` pages).

---

## Entry 8 — 2026-12-10: Unified Green-Box Landing Layout

### Activities Completed
- **Hero & `ScrollExpand` Flow Support:**
  - Added `contentAlwaysVisible` prop and `.scroll-expand__overlay--flow` styling to `ScrollExpand.tsx` / `ScrollExpand.css` so hero content stays immediately visible, interactive, and dynamically height-measured on mobile and desktop viewports.
  - Placed `HeroSection` (headline, search bar, CTAs, and Harbor Care Dental interactive slot preview) directly inside the expanding `<ScrollExpand />` green frame, eliminating the separate redundant `"One calm calendar."` band (`scroll-showcase-section.tsx` removed).
- **Unified Forest-Green Landing Container (`src/app/page.tsx`):**
  - Wrapped `HeroSection`, `CategoriesSection`, `FeaturedProvidersSection`, `HowItWorksSection`, `BenefitsSection`, and `ProviderCtaSection` inside one cohesive rounded `#193B2A` forest-green container (`max-w-[1440px] rounded-[28px]`) sitting over `#F7F8F6` and transitioning smoothly into the atmospheric CTA `Footer`.
  - Updated section headings (`text-white`), sage eyebrow/subtext (`#DDE8DF`), and crisp white/sage `FlipCard` surfaces across all landing sections for clean contrast.
- **Verification:** `npm run typecheck`, `npm run lint` (`0` warnings/errors), `npm run build` (`24/24` pages), and `next start` HTTP `200` smoke check on `/`, `/explore`, and `/about` all passed.

---

## Entry 9 — 2026-12-10: Dark Obsidian-Emerald Redesign, Scroll-Choreographed Landing Experience & Port Diagnostics

### Activities Completed
- **Theme Tokens & Primitives Overhaul:**
  - Updated `frontend/src/app/globals.css` (`#060807` dark background, `#0D120F` obsidian cards, `#E5E8E6` high-contrast primary pills, `#34D399` emerald ring, `color-scheme: dark`, dark `<option>` styling, `.emerald-stage-bg` radial emerald gradient) and `frontend/tailwind.config.ts` (`Plus Jakarta Sans` typography, `emeraldGlow` shadows).
  - Updated shared UI primitives (`button.tsx`, `card.tsx`, `input.tsx`, `badge.tsx`, `dropdown-menu.tsx`, `form-field.tsx`, `textarea.tsx`, `select.tsx`, `dialog.tsx`), layout/navigation (`navbar.tsx` with scroll-fading tagline & drawer menu, `floating-controls.tsx` quick-search modal & back-to-top controls, `footer.tsx` 4-column directory & monumental watermark), and `brand-logo.tsx`, `search-bar.tsx`, `FlipCard.css`.
- **Full Landing Architecture (`src/components/landing/*` & `src/app/page.tsx`):**
  - Built 6 cohesive interactive sections preserving all QueueLess booking/discovery links & fallback showcase behavior: `HeroSection` (emerald stage, `DiscoverySearchBar`, scroll-reactive laptop app preview with interactive slot selection, partner logos), `FeatureShowcaseSection` (sticky 2-column feature walkthrough + `FlipCard` decision card), `ArchitectureLayersSection` (3-layer isometric diagram), `EcosystemHubSection` (radial `Q` network hub + 8 flippable category tiles), `SocialProofSection` (interactive reviewer switcher + Featured Providers `FlipCard` grid), and `PricingFaqSection` (3 role/plan cards, FAQ accordion, closing `ScrollExpand` emerald workspace preview).
  - Removed 5 superseded legacy landing component files (`categories-section.tsx`, `featured-providers-section.tsx`, `how-it-works-section.tsx`, `benefits-section.tsx`, `provider-cta-section.tsx`).
- **Dark-Mode Consistency Across All App Routes:**
  - Updated `login/page.tsx`, `register/page.tsx`, `explore/page.tsx`, `providers/[slug]/page.tsx`, `about/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `state-panels.tsx`, `status-badge.tsx`, `appointment-calendar.tsx`, `role-guard.tsx`, `provider-nav.tsx`, `admin-nav.tsx`, plus alert banners and native `<select>` elements in `dashboard/appointments`, `provider/*`, and `admin/*` pages.
- **Verification & Port Conflict Findings:**
  - Passed `npm run typecheck`, `npm run lint` (`0` warnings/errors), `npm test` (`11/11` Vitest tests), and `npm run build` (`24/24` Next.js static/dynamic routes).
  - Diagnosed earlier `"its not opeing"` browser issue: stale/already-running processes on TCP ports `4000` and `3000` caused `backend` to crash with `EADDRINUSE :::4000` and `next dev` to fall back silently to port `3001`. Verified production servers cleanly over HTTP (`127.0.0.1:4010/api/v1/health` -> `HTTP 200`; `127.0.0.1:3010` returned `HTTP 200` with `0` error hits on `/`, `/explore`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/providers/harbor-care-dental`, and expected `HTTP 307` auth redirects on `/dashboard/appointments`, `/provider`, `/admin`).

---

## Entry 10 — 2026-12-10: White Default Theme, India Localization & `@reactbits-pro/hero-51` Blocker Check

### Activities Completed
- **White Default Design System (`#FFFFFF` Canvas):**
  - Switched `frontend/src/app/globals.css`, `frontend/tailwind.config.ts`, `frontend/src/app/layout.tsx` (`lang="en-IN"`, `Toaster theme="light"`), and all shared UI primitives (`button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `select.tsx`, `textarea.tsx`, `form-field.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `state-panels.tsx`, `FlipCard.css`) to a default `#FFFFFF` background with `#0F1914` typography and crisp emerald accents (`#0B3B2A` / `#059669` / `#ECFDF5`).
  - Restyled navigation (`navbar.tsx`, `floating-controls.tsx`, `footer.tsx`, `brand-logo.tsx`, `search-bar.tsx`, `provider-nav.tsx`, `admin-nav.tsx`, `role-guard.tsx`, `appointment-calendar.tsx`), all 6 landing sections, static/discovery/auth routes (`/explore`, `/providers/[slug]`, `/login`, `/register`, `/about`, `/contact`, `/privacy`, `/terms`), and alert banners/`<select>` inputs across customer, provider, and admin dashboards.
- **Full India Localization (`INR ₹` & `Asia/Kolkata` IST):**
  - Updated `formatCurrency` (`currency = 'INR'`, `'en-IN'`) and `formatDateTime` (`'en-IN'`) in `frontend/src/lib/utils.ts`.
  - Replaced mock/seed catalogs (`frontend/src/data/mock-providers.ts`, `backend/src/scripts/seed.ts`) and showcase copy with Indian providers and cities (`Indiranagar Dental Studio` in Bengaluru, `Bandra Botanics Salon` in Mumbai, `Sankalp Math & CS Studio` in New Delhi, `Deccan Tech & Appliance Care` in Hyderabad, `Koregaon Mobility & Pilates` in Pune, `Adyar Paws & Grooming` in Chennai) and realistic INR pricing (`₹399`–`₹1,299`).
  - Updated backend schemas (`auth.routes.ts` timezone default `'Asia/Kolkata'`, `provider.routes.ts` currency default `'INR'`), phone placeholders (`+91`), frontend timezone fallbacks (`Asia/Kolkata`), and added additive migration `supabase/migrations/004_india_defaults.sql`.
- **`@reactbits-pro/hero-51` Check (Blocked on Registry Auth):**
  - Executed `npx --yes shadcn@latest add @reactbits-pro/hero-51 --yes` in `frontend/`. The CLI failed with `Unknown registry "@reactbits-pro"` because React Bits Pro (`https://pro.reactbits.dev/api/r/pro/{name}.json`) is a license-gated registry not configured in `frontend/components.json` and no `REACTBITS_LICENSE_KEY` exists in `.env` or environment variables. Left [hero-section.tsx](file:///home/debdritax24/Documents/QueueLess/frontend/src/components/landing/hero-section.tsx) cleanly styled on the white India theme without bypassing or fabricating the Pro block.
- **Verification:** `npm run typecheck`, `npm run lint` (`0` warnings/errors), `npm test` (`11/11` passing), `npm run build` (`24/24` routes), and production HTTP smoke check (`HTTP 200` on 9 public/auth/provider routes including `/providers/indiranagar-dental-studio`, `HTTP 307` on 3 protected routes, `HTTP 200` on `/api/v1/health`) all passed.
