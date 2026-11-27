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
