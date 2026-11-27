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
