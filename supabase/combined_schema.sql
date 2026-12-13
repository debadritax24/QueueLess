-- ============================================================================
-- QueueLess Migration 001: Extensions, Enums, Tables, Constraints, Triggers
-- ============================================================================

-- 1. Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Custom Enum Types
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('customer', 'provider', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.provider_category AS ENUM (
    'clinic', 'salon', 'tutor', 'repair', 'consulting', 'fitness', 'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.provider_approval_status AS ENUM (
    'pending', 'approved', 'rejected', 'suspended'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.appointment_status AS ENUM (
    'pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rejected', 'no_show'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.report_target_type AS ENUM (
    'provider', 'customer', 'appointment', 'service'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.report_status AS ENUM (
    'open', 'under_review', 'resolved', 'dismissed'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Generic updated_at Trigger Function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. Core Tables
-- ============================================================================

-- 4.1 Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  phone text,
  avatar_url text,
  role public.user_role NOT NULL DEFAULT 'customer',
  is_active boolean NOT NULL DEFAULT true,
  timezone text NOT NULL DEFAULT 'UTC',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role_active
  ON public.profiles (role, is_active);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.2 Service Providers
CREATE TABLE IF NOT EXISTS public.service_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name text NOT NULL CHECK (char_length(trim(business_name)) >= 2),
  slug text NOT NULL UNIQUE,
  category public.provider_category NOT NULL,
  description text,
  address text,
  city text,
  phone text,
  timezone text NOT NULL DEFAULT 'UTC',
  approval_status public.provider_approval_status NOT NULL DEFAULT 'pending',
  auto_confirm_bookings boolean NOT NULL DEFAULT false,
  status_reason text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_providers_approval_category_city
  ON public.service_providers (approval_status, category, city);

CREATE INDEX IF NOT EXISTS idx_providers_slug
  ON public.service_providers (slug);

DROP TRIGGER IF EXISTS trg_service_providers_updated_at ON public.service_providers;
CREATE TRIGGER trg_service_providers_updated_at
  BEFORE UPDATE ON public.service_providers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.3 Services
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text,
  category text NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
  buffer_minutes integer NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 120),
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_services_provider_name UNIQUE (provider_id, name)
);

CREATE INDEX IF NOT EXISTS idx_services_provider_active
  ON public.services (provider_id, is_active);

CREATE INDEX IF NOT EXISTS idx_services_category_price
  ON public.services (category, price_cents)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.4 Provider Weekly Availability
CREATE TABLE IF NOT EXISTS public.provider_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_availability_time_order CHECK (end_time > start_time),
  CONSTRAINT uq_provider_availability_slot UNIQUE (provider_id, day_of_week, start_time, end_time)
);

CREATE INDEX IF NOT EXISTS idx_provider_availability_lookup
  ON public.provider_availability (provider_id, day_of_week)
  WHERE is_available = true;

DROP TRIGGER IF EXISTS trg_provider_availability_updated_at ON public.provider_availability;
CREATE TRIGGER trg_provider_availability_updated_at
  BEFORE UPDATE ON public.provider_availability
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent overlapping active shifts on the same day_of_week for a provider
CREATE OR REPLACE FUNCTION public.check_availability_no_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_available THEN
    IF EXISTS (
      SELECT 1
      FROM public.provider_availability pa
      WHERE pa.provider_id = NEW.provider_id
        AND pa.day_of_week = NEW.day_of_week
        AND pa.is_available = true
        AND pa.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND NEW.start_time < pa.end_time
        AND NEW.end_time > pa.start_time
    ) THEN
      RAISE EXCEPTION 'Availability window overlaps with an existing shift on day %', NEW.day_of_week
        USING ERRCODE = '23P01';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provider_availability_no_overlap ON public.provider_availability;
CREATE TRIGGER trg_provider_availability_no_overlap
  BEFORE INSERT OR UPDATE ON public.provider_availability
  FOR EACH ROW EXECUTE FUNCTION public.check_availability_no_overlap();

-- 4.5 Provider Availability Exceptions (Holidays / Custom Hours)
CREATE TABLE IF NOT EXISTS public.provider_availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  exception_date date NOT NULL,
  is_closed boolean NOT NULL DEFAULT true,
  start_time time,
  end_time time,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_exception_date UNIQUE (provider_id, exception_date),
  CONSTRAINT chk_exception_hours CHECK (
    (is_closed = true AND start_time IS NULL AND end_time IS NULL)
    OR (is_closed = false AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
  )
);

-- 4.6 Appointments
CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  provider_id uuid NOT NULL REFERENCES public.service_providers(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  appointment_date date NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  blocked_until timestamptz NOT NULL,
  status public.appointment_status NOT NULL DEFAULT 'pending',
  price_cents_snapshot integer NOT NULL CHECK (price_cents_snapshot >= 0),
  duration_minutes_snapshot integer NOT NULL CHECK (duration_minutes_snapshot BETWEEN 5 AND 480),
  customer_notes text,
  provider_notes text,
  cancellation_reason text,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reschedule_count integer NOT NULL DEFAULT 0 CHECK (reschedule_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_appointment_times CHECK (end_at > start_at AND blocked_until >= end_at)
);

-- Zero double-booking database-level GIST exclusion constraint
ALTER TABLE public.appointments
  DROP CONSTRAINT IF EXISTS excl_appointments_no_provider_overlap;

ALTER TABLE public.appointments
  ADD CONSTRAINT excl_appointments_no_provider_overlap
  EXCLUDE USING gist (
    provider_id WITH =,
    tstzrange(start_at, blocked_until, '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed', 'in_progress'));

CREATE INDEX IF NOT EXISTS idx_appointments_customer_start
  ON public.appointments (customer_id, start_at DESC);

CREATE INDEX IF NOT EXISTS idx_appointments_provider_date_status
  ON public.appointments (provider_id, appointment_date, status);

CREATE INDEX IF NOT EXISTS idx_appointments_status_start
  ON public.appointments (status, start_at);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4.7 Appointment Status History (Immutable Audit Trail)
CREATE TABLE IF NOT EXISTS public.appointment_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  previous_status public.appointment_status,
  new_status public.appointment_status NOT NULL,
  changed_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  changed_by_role public.user_role NOT NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_status_history_appointment_created
  ON public.appointment_status_history (appointment_id, created_at ASC);

-- 4.8 Activity Reports
CREATE TABLE IF NOT EXISTS public.activity_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  target_type public.report_target_type NOT NULL,
  target_provider_id uuid REFERENCES public.service_providers(id) ON DELETE SET NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  reason_category text NOT NULL,
  description text NOT NULL CHECK (char_length(trim(description)) >= 10),
  status public.report_status NOT NULL DEFAULT 'open',
  admin_notes text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_report_has_target CHECK (
    target_provider_id IS NOT NULL
    OR target_user_id IS NOT NULL
    OR target_appointment_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created
  ON public.activity_reports (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_activity_reports_updated_at ON public.activity_reports;
CREATE TRIGGER trg_activity_reports_updated_at
  BEFORE UPDATE ON public.activity_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. Security Triggers (Signup Role Guard & Privilege Tampering Guards)
-- ============================================================================

-- Automatically create a profile row whenever a Supabase Auth user signs up.
-- Explicitly blocks self-assigning 'admin'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text;
  v_assigned_role public.user_role;
  v_full_name text;
BEGIN
  v_requested_role := lower(COALESCE(NEW.raw_user_meta_data ->> 'role', 'customer'));
  IF v_requested_role = 'provider' THEN
    v_assigned_role := 'provider';
  ELSE
    v_assigned_role := 'customer';
  END IF;

  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL OR char_length(v_full_name) < 2 THEN
    v_full_name := split_part(COALESCE(NEW.email, 'User'), '@', 1);
    IF char_length(v_full_name) < 2 THEN
      v_full_name := 'QueueLess User';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, role, timezone)
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), ''),
    v_assigned_role,
    COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'timezone', '')), ''), 'UTC')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent direct authenticated clients from changing their own role or is_active
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('role', true) IN ('authenticated', 'anon') THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role = 'admin' AND p.is_active = true
      ) THEN
        RAISE EXCEPTION 'Only administrators may alter role or account active status'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_no_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_no_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Prevent providers from self-approving via direct client queries
CREATE OR REPLACE FUNCTION public.prevent_provider_approval_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('role', true) IN ('authenticated', 'anon') THEN
    IF NEW.approval_status IS DISTINCT FROM OLD.approval_status
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.status_reason IS DISTINCT FROM OLD.status_reason THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role = 'admin' AND p.is_active = true
      ) THEN
        RAISE EXCEPTION 'Only administrators may modify provider approval status'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provider_no_approval_tamper ON public.service_providers;
CREATE TRIGGER trg_provider_no_approval_tamper
  BEFORE UPDATE ON public.service_providers
  FOR EACH ROW EXECUTE FUNCTION public.prevent_provider_approval_tampering();
-- ============================================================================
-- QueueLess Migration 002: Row Level Security (RLS) Policies
-- ============================================================================

-- Helper functions (SECURITY DEFINER avoids recursive RLS evaluation on profiles)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.my_provider_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sp.id
  FROM public.service_providers sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.user_id = auth.uid()
    AND p.is_active = true
  LIMIT 1;
$$;

-- Enable RLS across all public tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_availability_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_reports ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. profiles
-- ============================================================================
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own_or_admin ON public.profiles;
CREATE POLICY profiles_update_own_or_admin ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- ============================================================================
-- 2. service_providers
-- ============================================================================
DROP POLICY IF EXISTS providers_select_public_own_or_admin ON public.service_providers;
CREATE POLICY providers_select_public_own_or_admin ON public.service_providers
  FOR SELECT
  USING (
    approval_status = 'approved'
    OR auth.uid() = user_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS providers_insert_self ON public.service_providers;
CREATE POLICY providers_insert_self ON public.service_providers
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'provider' AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS providers_update_own_or_admin ON public.service_providers;
CREATE POLICY providers_update_own_or_admin ON public.service_providers
  FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS providers_delete_admin_only ON public.service_providers;
CREATE POLICY providers_delete_admin_only ON public.service_providers
  FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 3. services
-- ============================================================================
DROP POLICY IF EXISTS services_select_public_own_or_admin ON public.services;
CREATE POLICY services_select_public_own_or_admin ON public.services
  FOR SELECT
  USING (
    (
      is_active = true
      AND EXISTS (
        SELECT 1 FROM public.service_providers sp
        WHERE sp.id = services.provider_id AND sp.approval_status = 'approved'
      )
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS services_manage_own_provider ON public.services;
CREATE POLICY services_manage_own_provider ON public.services
  FOR ALL
  USING (provider_id = public.my_provider_id() OR public.is_admin())
  WITH CHECK (provider_id = public.my_provider_id() OR public.is_admin());

-- ============================================================================
-- 4. provider_availability
-- ============================================================================
DROP POLICY IF EXISTS availability_select_public_own_or_admin ON public.provider_availability;
CREATE POLICY availability_select_public_own_or_admin ON public.provider_availability
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.service_providers sp
      WHERE sp.id = provider_availability.provider_id AND sp.approval_status = 'approved'
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS availability_manage_own_provider ON public.provider_availability;
CREATE POLICY availability_manage_own_provider ON public.provider_availability
  FOR ALL
  USING (provider_id = public.my_provider_id() OR public.is_admin())
  WITH CHECK (provider_id = public.my_provider_id() OR public.is_admin());

-- ============================================================================
-- 5. provider_availability_exceptions
-- ============================================================================
DROP POLICY IF EXISTS exceptions_select_public_own_or_admin ON public.provider_availability_exceptions;
CREATE POLICY exceptions_select_public_own_or_admin ON public.provider_availability_exceptions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.service_providers sp
      WHERE sp.id = provider_availability_exceptions.provider_id AND sp.approval_status = 'approved'
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS exceptions_manage_own_provider ON public.provider_availability_exceptions;
CREATE POLICY exceptions_manage_own_provider ON public.provider_availability_exceptions
  FOR ALL
  USING (provider_id = public.my_provider_id() OR public.is_admin())
  WITH CHECK (provider_id = public.my_provider_id() OR public.is_admin());

-- ============================================================================
-- 6. appointments
-- ============================================================================
-- Bookings must be created/modified through atomic RPCs or backend service role
DROP POLICY IF EXISTS appointments_select_participant_or_admin ON public.appointments;
CREATE POLICY appointments_select_participant_or_admin ON public.appointments
  FOR SELECT
  USING (
    customer_id = auth.uid()
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

-- ============================================================================
-- 7. appointment_status_history (Strictly Immutable Audit Trail)
-- ============================================================================
DROP POLICY IF EXISTS history_select_participant_or_admin ON public.appointment_status_history;
CREATE POLICY history_select_participant_or_admin ON public.appointment_status_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.appointments a
      WHERE a.id = appointment_status_history.appointment_id
        AND (
          a.customer_id = auth.uid()
          OR a.provider_id = public.my_provider_id()
          OR public.is_admin()
        )
    )
  );

CREATE OR REPLACE FUNCTION public.prevent_history_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'appointment_status_history is immutable and cannot be modified or deleted'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_history_immutable ON public.appointment_status_history;
CREATE TRIGGER trg_history_immutable
  BEFORE UPDATE OR DELETE ON public.appointment_status_history
  FOR EACH ROW EXECUTE FUNCTION public.prevent_history_mutation();

-- ============================================================================
-- 8. activity_reports
-- ============================================================================
DROP POLICY IF EXISTS reports_select_own_or_admin ON public.activity_reports;
CREATE POLICY reports_select_own_or_admin ON public.activity_reports
  FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS reports_insert_authenticated ON public.activity_reports;
CREATE POLICY reports_insert_authenticated ON public.activity_reports
  FOR INSERT
  WITH CHECK (
    reporter_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS reports_update_admin_only ON public.activity_reports;
CREATE POLICY reports_update_admin_only ON public.activity_reports
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
-- ============================================================================
-- QueueLess Migration 003: Atomic Transactional RPC Functions
-- ============================================================================

-- Helper: Validate that [p_start_at, p_end_at] falls completely within
-- provider working hours (checking date exception first, then weekly schedule).
CREATE OR REPLACE FUNCTION public.assert_slot_within_provider_availability(
  p_provider_id uuid,
  p_timezone text,
  p_start_at timestamptz,
  p_end_at timestamptz
)
RETURNS date
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_local_start timestamp;
  v_local_end timestamp;
  v_local_date date;
  v_local_end_date date;
  v_start_time time;
  v_end_time time;
  v_dow smallint;
  v_exc record;
BEGIN
  v_local_start := p_start_at AT TIME ZONE p_timezone;
  v_local_end := p_end_at AT TIME ZONE p_timezone;
  v_local_date := v_local_start::date;
  v_local_end_date := v_local_end::date;
  v_start_time := v_local_start::time;
  v_end_time := v_local_end::time;

  -- Appointments must fit within a single business calendar day window
  IF v_local_end_date <> v_local_date OR v_end_time <= v_start_time THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: Appointment crosses day boundary or has invalid duration'
      USING ERRCODE = 'P0001';
  END IF;

  -- Check date-specific exception override first
  SELECT *
  INTO v_exc
  FROM public.provider_availability_exceptions
  WHERE provider_id = p_provider_id
    AND exception_date = v_local_date
  LIMIT 1;

  IF FOUND THEN
    IF v_exc.is_closed THEN
      RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: Provider is closed on %', v_local_date
        USING ERRCODE = 'P0001';
    END IF;

    IF NOT (v_start_time >= v_exc.start_time AND v_end_time <= v_exc.end_time) THEN
      RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: Requested time is outside custom hours on %', v_local_date
        USING ERRCODE = 'P0001';
    END IF;

    RETURN v_local_date;
  END IF;

  -- Fall back to recurring weekly schedule (0 = Sunday .. 6 = Saturday)
  v_dow := EXTRACT(DOW FROM v_local_date)::smallint;

  IF NOT EXISTS (
    SELECT 1
    FROM public.provider_availability pa
    WHERE pa.provider_id = p_provider_id
      AND pa.day_of_week = v_dow
      AND pa.is_available = true
      AND v_start_time >= pa.start_time
      AND v_end_time <= pa.end_time
  ) THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: Requested time is outside provider working hours'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN v_local_date;
END;
$$;

-- ============================================================================
-- 1. create_appointment_atomic
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_appointment_atomic(
  p_customer_id uuid,
  p_provider_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_customer_notes text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer record;
  v_provider record;
  v_service record;
  v_local_date date;
  v_end_at timestamptz;
  v_blocked_until timestamptz;
  v_initial_status public.appointment_status;
  v_created public.appointments;
BEGIN
  -- Serialize bookings per provider by locking provider row
  SELECT sp.*, p.is_active AS owner_is_active
  INTO v_provider
  FROM public.service_providers sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.id = p_provider_id
  FOR UPDATE OF sp;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Service provider not found' USING ERRCODE = 'P0001';
  END IF;

  IF v_provider.approval_status <> 'approved' OR NOT v_provider.owner_is_active THEN
    RAISE EXCEPTION 'PROVIDER_UNAVAILABLE: Service provider is not currently accepting bookings'
      USING ERRCODE = 'P0001';
  END IF;

  -- Verify customer
  SELECT * INTO v_customer
  FROM public.profiles
  WHERE id = p_customer_id;

  IF NOT FOUND OR NOT v_customer.is_active THEN
    RAISE EXCEPTION 'ACCOUNT_SUSPENDED: Customer account is inactive or missing'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_customer.role <> 'customer' THEN
    RAISE EXCEPTION 'FORBIDDEN_ROLE: Only customer accounts can book appointments'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_provider.user_id = p_customer_id THEN
    RAISE EXCEPTION 'FORBIDDEN_ACTION: Providers cannot book appointments with themselves'
      USING ERRCODE = 'P0001';
  END IF;

  -- Verify service
  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id
    AND provider_id = p_provider_id;

  IF NOT FOUND OR NOT v_service.is_active THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Service does not exist or is inactive'
      USING ERRCODE = 'P0001';
  END IF;

  -- Reject past bookings (with 5-minute buffer safety or strict now())
  IF p_start_at <= now() THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: Past time slots cannot be booked'
      USING ERRCODE = 'P0001';
  END IF;

  v_end_at := p_start_at + make_interval(mins => v_service.duration_minutes);
  v_blocked_until := v_end_at + make_interval(mins => v_service.buffer_minutes);

  v_local_date := public.assert_slot_within_provider_availability(
    p_provider_id,
    v_provider.timezone,
    p_start_at,
    v_end_at
  );

  v_initial_status := CASE
    WHEN v_provider.auto_confirm_bookings THEN 'confirmed'::public.appointment_status
    ELSE 'pending'::public.appointment_status
  END;

  BEGIN
    INSERT INTO public.appointments (
      customer_id,
      provider_id,
      service_id,
      appointment_date,
      start_at,
      end_at,
      blocked_until,
      status,
      price_cents_snapshot,
      duration_minutes_snapshot,
      customer_notes
    )
    VALUES (
      p_customer_id,
      p_provider_id,
      p_service_id,
      v_local_date,
      p_start_at,
      v_end_at,
      v_blocked_until,
      v_initial_status,
      v_service.price_cents,
      v_service.duration_minutes,
      NULLIF(trim(COALESCE(p_customer_notes, '')), '')
    )
    RETURNING * INTO v_created;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION 'SLOT_CONFLICT: The selected appointment slot is no longer available'
        USING ERRCODE = 'P0001';
  END;

  INSERT INTO public.appointment_status_history (
    appointment_id,
    previous_status,
    new_status,
    changed_by,
    changed_by_role,
    reason,
    metadata
  )
  VALUES (
    v_created.id,
    NULL,
    v_initial_status,
    p_customer_id,
    'customer',
    'Appointment created',
    jsonb_build_object(
      'action', 'created',
      'start_at', v_created.start_at,
      'end_at', v_created.end_at
    )
  );

  RETURN v_created;
END;
$$;

-- ============================================================================
-- 2. reschedule_appointment_atomic
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reschedule_appointment_atomic(
  p_appointment_id uuid,
  p_actor_id uuid,
  p_new_start_at timestamptz,
  p_reason text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appt public.appointments;
  v_provider record;
  v_service record;
  v_new_end_at timestamptz;
  v_new_blocked_until timestamptz;
  v_new_local_date date;
  v_old_start_at timestamptz;
  v_updated public.appointments;
BEGIN
  SELECT * INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Appointment not found' USING ERRCODE = 'P0001';
  END IF;

  IF v_appt.customer_id <> p_actor_id THEN
    RAISE EXCEPTION 'FORBIDDEN_RESOURCE: You may only reschedule your own appointments'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT sp.*, p.is_active AS owner_is_active
  INTO v_provider
  FROM public.service_providers sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.id = v_appt.provider_id
  FOR UPDATE OF sp;

  IF v_provider.approval_status <> 'approved' OR NOT v_provider.owner_is_active THEN
    RAISE EXCEPTION 'PROVIDER_UNAVAILABLE: Provider is not currently active'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_appt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Only pending or confirmed appointments can be rescheduled'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_appt.start_at <= now() THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Past or started appointments cannot be rescheduled'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_new_start_at <= now() THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY: New appointment time must be in the future'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = v_appt.service_id;

  v_old_start_at := v_appt.start_at;
  v_new_end_at := p_new_start_at + make_interval(mins => v_appt.duration_minutes_snapshot);
  v_new_blocked_until := v_new_end_at + make_interval(mins => COALESCE(v_service.buffer_minutes, 0));

  v_new_local_date := public.assert_slot_within_provider_availability(
    v_appt.provider_id,
    v_provider.timezone,
    p_new_start_at,
    v_new_end_at
  );

  BEGIN
    UPDATE public.appointments
    SET
      appointment_date = v_new_local_date,
      start_at = p_new_start_at,
      end_at = v_new_end_at,
      blocked_until = v_new_blocked_until,
      reschedule_count = reschedule_count + 1
    WHERE id = p_appointment_id
    RETURNING * INTO v_updated;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION 'SLOT_CONFLICT: The selected new slot is not available'
        USING ERRCODE = 'P0001';
  END;

  INSERT INTO public.appointment_status_history (
    appointment_id,
    previous_status,
    new_status,
    changed_by,
    changed_by_role,
    reason,
    metadata
  )
  VALUES (
    v_updated.id,
    v_appt.status,
    v_updated.status,
    p_actor_id,
    'customer',
    COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'Appointment rescheduled'),
    jsonb_build_object(
      'action', 'rescheduled',
      'old_start_at', v_old_start_at,
      'new_start_at', p_new_start_at
    )
  );

  RETURN v_updated;
END;
$$;

-- ============================================================================
-- 3. transition_appointment_status_atomic
-- ============================================================================
CREATE OR REPLACE FUNCTION public.transition_appointment_status_atomic(
  p_appointment_id uuid,
  p_actor_id uuid,
  p_actor_role public.user_role,
  p_new_status public.appointment_status,
  p_reason text DEFAULT NULL,
  p_provider_notes text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appt public.appointments;
  v_provider_user_id uuid;
  v_allowed boolean := false;
  v_updated public.appointments;
BEGIN
  SELECT * INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Appointment not found' USING ERRCODE = 'P0001';
  END IF;

  SELECT user_id INTO v_provider_user_id
  FROM public.service_providers
  WHERE id = v_appt.provider_id;

  -- Authorization check
  IF p_actor_role = 'customer' THEN
    IF v_appt.customer_id <> p_actor_id THEN
      RAISE EXCEPTION 'FORBIDDEN_RESOURCE: Cannot modify another customer appointment'
        USING ERRCODE = 'P0001';
    END IF;
    IF v_appt.status IN ('pending', 'confirmed') AND p_new_status = 'cancelled' THEN
      IF v_appt.start_at <= now() THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Past appointments cannot be cancelled'
          USING ERRCODE = 'P0001';
      END IF;
      v_allowed := true;
    END IF;
  ELSIF p_actor_role = 'provider' THEN
    IF v_provider_user_id <> p_actor_id THEN
      RAISE EXCEPTION 'FORBIDDEN_RESOURCE: Providers can only manage their own appointments'
        USING ERRCODE = 'P0001';
    END IF;
    IF v_appt.status = 'pending' AND p_new_status IN ('confirmed', 'rejected') THEN
      v_allowed := true;
    ELSIF v_appt.status = 'confirmed' AND p_new_status IN ('in_progress', 'completed', 'no_show', 'cancelled') THEN
      IF p_new_status = 'no_show' AND now() < v_appt.start_at THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Cannot mark no_show before appointment start time'
          USING ERRCODE = 'P0001';
      END IF;
      v_allowed := true;
    ELSIF v_appt.status = 'in_progress' AND p_new_status = 'completed' THEN
      v_allowed := true;
    END IF;
  ELSIF p_actor_role = 'admin' THEN
    IF v_appt.status IN ('pending', 'confirmed') AND p_new_status = 'cancelled' THEN
      v_allowed := true;
    END IF;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Transition from % to % is not permitted for role %',
      v_appt.status, p_new_status, p_actor_role
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.appointments
  SET
    status = p_new_status,
    cancellation_reason = CASE
      WHEN p_new_status IN ('cancelled', 'rejected') THEN COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), cancellation_reason)
      ELSE cancellation_reason
    END,
    cancelled_by = CASE
      WHEN p_new_status IN ('cancelled', 'rejected') THEN p_actor_id
      ELSE cancelled_by
    END,
    provider_notes = CASE
      WHEN p_actor_role = 'provider' AND p_provider_notes IS NOT NULL THEN NULLIF(trim(p_provider_notes), '')
      ELSE provider_notes
    END
  WHERE id = p_appointment_id
  RETURNING * INTO v_updated;

  INSERT INTO public.appointment_status_history (
    appointment_id,
    previous_status,
    new_status,
    changed_by,
    changed_by_role,
    reason,
    metadata
  )
  VALUES (
    v_updated.id,
    v_appt.status,
    p_new_status,
    p_actor_id,
    p_actor_role,
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    jsonb_build_object('action', 'status_transition')
  );

  RETURN v_updated;
END;
$$;


-- ============================================================================
-- QueueLess Migration 004: India Localization Defaults
-- ============================================================================
ALTER TABLE public.profiles
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

ALTER TABLE public.service_providers
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

ALTER TABLE public.services
  ALTER COLUMN currency SET DEFAULT 'INR';

-- ============================================================================
-- QueueLess Migration 005: Username Support on Profiles
-- ============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_username_format
    CHECK (username IS NULL OR username ~ '^[a-z0-9._-]{3,30}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text;
  v_assigned_role public.user_role;
  v_full_name text;
  v_username text;
BEGIN
  v_requested_role := lower(COALESCE(NEW.raw_user_meta_data ->> 'role', 'customer'));
  IF v_requested_role = 'provider' THEN
    v_assigned_role := 'provider';
  ELSE
    v_assigned_role := 'customer';
  END IF;

  v_username := NULLIF(lower(trim(COALESCE(NEW.raw_user_meta_data ->> 'username', ''))), '');
  IF v_username IS NOT NULL AND v_username !~ '^[a-z0-9._-]{3,30}$' THEN
    v_username := NULL;
  END IF;

  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL OR char_length(v_full_name) < 2 THEN
    v_full_name := COALESCE(v_username, split_part(COALESCE(NEW.email, 'User'), '@', 1));
    IF char_length(v_full_name) < 2 THEN
      v_full_name := 'QueueLess User';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, username, full_name, phone, role, timezone)
  VALUES (
    NEW.id,
    NEW.email,
    v_username,
    v_full_name,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), ''),
    v_assigned_role,
    COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'timezone', '')), ''), 'Asia/Kolkata')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;


-- ============================================================================
-- QueueLess Migration 006: Security Hardening for SECURITY DEFINER RPCs
-- ============================================================================
REVOKE ALL ON FUNCTION public.create_appointment_atomic(uuid, uuid, uuid, timestamptz, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_appointment_atomic(uuid, uuid, uuid, timestamptz, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.reschedule_appointment_atomic(uuid, uuid, timestamptz, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reschedule_appointment_atomic(uuid, uuid, timestamptz, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.transition_appointment_status_atomic(uuid, uuid, public.user_role, public.appointment_status, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_appointment_status_atomic(uuid, uuid, public.user_role, public.appointment_status, text, text)
  TO service_role;
