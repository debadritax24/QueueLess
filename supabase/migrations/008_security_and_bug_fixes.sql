-- ============================================================================
-- QueueLess Migration 008: Security Hardening, RLS Integrity & Atomic Fixes
-- ============================================================================

-- 1. Prevent provider self-approval on INSERT & UPDATE via PostgREST
CREATE OR REPLACE FUNCTION public.protect_provider_approval_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) IN ('authenticated', 'anon') THEN
    IF NOT public.is_admin() THEN
      IF TG_OP = 'INSERT' THEN
        IF NEW.approval_status IS DISTINCT FROM 'pending'
           OR NEW.status_reason IS NOT NULL
           OR NEW.reviewed_by IS NOT NULL
           OR NEW.reviewed_at IS NOT NULL THEN
          RAISE EXCEPTION 'FORBIDDEN_ACTION: New providers cannot self-approve or set moderation fields.'
            USING ERRCODE = '42501';
        END IF;
      ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.approval_status IS DISTINCT FROM OLD.approval_status
           OR NEW.status_reason IS DISTINCT FROM OLD.status_reason
           OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
           OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
           OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
          RAISE EXCEPTION 'FORBIDDEN_ACTION: Only administrators may alter provider approval status.'
            USING ERRCODE = '42501';
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provider_no_approval_tamper ON public.service_providers;
CREATE TRIGGER trg_provider_no_approval_tamper
BEFORE INSERT OR UPDATE ON public.service_providers
FOR EACH ROW EXECUTE FUNCTION public.protect_provider_approval_fields();

DROP POLICY IF EXISTS providers_insert_self ON public.service_providers;
CREATE POLICY providers_insert_self ON public.service_providers
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND approval_status = 'pending'
    AND status_reason IS NULL
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'provider' AND p.is_active = true
    )
  );

-- 2. Protect profiles.email / created_at / role / is_active & enforce is_active on updates
CREATE OR REPLACE FUNCTION public.protect_profile_privilege_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) IN ('authenticated', 'anon') THEN
    IF NOT public.is_admin() THEN
      IF NEW.role IS DISTINCT FROM OLD.role
         OR NEW.is_active IS DISTINCT FROM OLD.is_active
         OR NEW.email IS DISTINCT FROM OLD.email
         OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'FORBIDDEN_ACTION: Only administrators may change account role, email, or status.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS profiles_update_own_or_admin ON public.profiles;
CREATE POLICY profiles_update_own_or_admin ON public.profiles
  FOR UPDATE
  USING ((auth.uid() = id AND is_active = true) OR public.is_admin())
  WITH CHECK ((auth.uid() = id AND is_active = true) OR public.is_admin());

DROP POLICY IF EXISTS providers_update_own_or_admin ON public.service_providers;
CREATE POLICY providers_update_own_or_admin ON public.service_providers
  FOR UPDATE
  USING (
    (
      auth.uid() = user_id
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active = true)
    )
    OR public.is_admin()
  )
  WITH CHECK (
    (
      auth.uid() = user_id
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active = true)
    )
    OR public.is_admin()
  );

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
    AND p.role = 'provider'
    AND p.is_active = true
  LIMIT 1;
$$;

-- 3. Require owner.is_active = true on public catalog SELECT policies
DROP POLICY IF EXISTS providers_select_public_own_or_admin ON public.service_providers;
CREATE POLICY providers_select_public_own_or_admin ON public.service_providers
  FOR SELECT
  USING (
    (
      approval_status = 'approved'
      AND EXISTS (
        SELECT 1 FROM public.profiles owner
        WHERE owner.id = service_providers.user_id AND owner.is_active = true
      )
    )
    OR auth.uid() = user_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS services_select_public_own_or_admin ON public.services;
CREATE POLICY services_select_public_own_or_admin ON public.services
  FOR SELECT
  USING (
    (
      is_active = true
      AND EXISTS (
        SELECT 1
        FROM public.service_providers sp
        JOIN public.profiles owner ON owner.id = sp.user_id
        WHERE sp.id = services.provider_id
          AND sp.approval_status = 'approved'
          AND owner.is_active = true
      )
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS availability_select_public_own_or_admin ON public.provider_availability;
CREATE POLICY availability_select_public_own_or_admin ON public.provider_availability
  FOR SELECT
  USING (
    (
      is_available = true
      AND EXISTS (
        SELECT 1
        FROM public.service_providers sp
        JOIN public.profiles owner ON owner.id = sp.user_id
        WHERE sp.id = provider_availability.provider_id
          AND sp.approval_status = 'approved'
          AND owner.is_active = true
      )
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS exceptions_select_public_own_or_admin ON public.provider_availability_exceptions;
CREATE POLICY exceptions_select_public_own_or_admin ON public.provider_availability_exceptions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.service_providers sp
      JOIN public.profiles owner ON owner.id = sp.user_id
      WHERE sp.id = provider_availability_exceptions.provider_id
        AND sp.approval_status = 'approved'
        AND owner.is_active = true
    )
    OR provider_id = public.my_provider_id()
    OR public.is_admin()
  );

-- 4. Prevent reporters from forging resolved/admin fields on activity_reports INSERT
DROP POLICY IF EXISTS reports_insert_authenticated ON public.activity_reports;
CREATE POLICY reports_insert_authenticated ON public.activity_reports
  FOR INSERT
  WITH CHECK (
    auth.uid() = reporter_id
    AND status = 'open'
    AND admin_notes IS NULL
    AND resolved_by IS NULL
    AND resolved_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true
    )
  );

-- 5. Make handle_new_user resilient to duplicate username collisions
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text;
  v_safe_role public.user_role := 'customer';
  v_full_name text;
  v_timezone text;
  v_username text;
BEGIN
  v_requested_role := COALESCE(new.raw_user_meta_data ->> 'role', 'customer');
  IF v_requested_role IN ('customer', 'provider') THEN
    v_safe_role := v_requested_role::public.user_role;
  ELSE
    v_safe_role := 'customer';
  END IF;

  v_username := NULLIF(lower(trim(COALESCE(new.raw_user_meta_data ->> 'username', ''))), '');
  IF v_username IS NOT NULL AND v_username !~ '^[a-z0-9._-]{3,30}$' THEN
    v_username := NULL;
  END IF;

  v_full_name := COALESCE(
    NULLIF(trim(COALESCE(new.raw_user_meta_data ->> 'full_name', '')), ''),
    v_username,
    NULLIF(split_part(COALESCE(new.email, ''), '@', 1), ''),
    'QueueLess User'
  );
  IF char_length(v_full_name) < 2 THEN
    v_full_name := v_full_name || ' User';
  END IF;

  v_timezone := COALESCE(
    NULLIF(trim(COALESCE(new.raw_user_meta_data ->> 'timezone', '')), ''),
    'Asia/Kolkata'
  );

  BEGIN
    INSERT INTO public.profiles (id, email, username, full_name, role, timezone)
    VALUES (new.id, COALESCE(new.email, ''), v_username, v_full_name, v_safe_role, v_timezone)
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION
    WHEN unique_violation THEN
      INSERT INTO public.profiles (id, email, username, full_name, role, timezone)
      VALUES (new.id, COALESCE(new.email, ''), NULL, v_full_name, v_safe_role, v_timezone)
      ON CONFLICT (id) DO NOTHING;
  END;

  RETURN new;
END;
$$;

-- 6. Harden atomic appointment RPCs (is_active checks, active service check, admin cancel in_progress)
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
  v_actor_active boolean;
  v_new_end_at timestamptz;
  v_new_blocked_until timestamptz;
  v_new_local_date date;
  v_old_start_at timestamptz;
  v_updated public.appointments;
BEGIN
  SELECT is_active INTO v_actor_active
  FROM public.profiles
  WHERE id = p_actor_id;

  IF NOT FOUND OR NOT v_actor_active THEN
    RAISE EXCEPTION 'ACCOUNT_SUSPENDED: Account is inactive or suspended'
      USING ERRCODE = 'P0001';
  END IF;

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

  IF NOT FOUND OR NOT v_service.is_active THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Service is no longer active for rescheduling'
      USING ERRCODE = 'P0001';
  END IF;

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
  v_provider record;
  v_actor_active boolean;
  v_allowed boolean := false;
  v_updated public.appointments;
BEGIN
  SELECT is_active INTO v_actor_active
  FROM public.profiles
  WHERE id = p_actor_id;

  IF NOT FOUND OR NOT v_actor_active THEN
    RAISE EXCEPTION 'ACCOUNT_SUSPENDED: Account is inactive or suspended'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Appointment not found' USING ERRCODE = 'P0001';
  END IF;

  SELECT sp.user_id, sp.approval_status, p.is_active AS owner_is_active
  INTO v_provider
  FROM public.service_providers sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.id = v_appt.provider_id;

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
    IF v_provider.user_id <> p_actor_id THEN
      RAISE EXCEPTION 'FORBIDDEN_RESOURCE: Providers can only manage their own appointments'
        USING ERRCODE = 'P0001';
    END IF;
    IF v_provider.approval_status <> 'approved' OR NOT v_provider.owner_is_active THEN
      RAISE EXCEPTION 'PROVIDER_UNAVAILABLE: Provider must be approved and active to update appointments'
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
    IF v_appt.status IN ('pending', 'confirmed', 'in_progress') AND p_new_status = 'cancelled' THEN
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

-- 7. Atomic provider weekly availability replacement RPC (service_role only)
CREATE OR REPLACE FUNCTION public.replace_provider_availability_atomic(
  p_provider_id uuid,
  p_windows jsonb
)
RETURNS SETOF public.provider_availability
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.provider_availability
  WHERE provider_id = p_provider_id;

  IF p_windows IS NULL OR jsonb_array_length(p_windows) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  INSERT INTO public.provider_availability (provider_id, day_of_week, start_time, end_time, is_available)
  SELECT
    p_provider_id,
    (elem->>'day_of_week')::smallint,
    (elem->>'start_time')::time,
    (elem->>'end_time')::time,
    COALESCE((elem->>'is_available')::boolean, true)
  FROM jsonb_array_elements(p_windows) AS elem
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_appointment_atomic(uuid, uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reschedule_appointment_atomic(uuid, uuid, timestamptz, text) TO service_role;

REVOKE ALL ON FUNCTION public.transition_appointment_status_atomic(uuid, uuid, public.user_role, public.appointment_status, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_appointment_status_atomic(uuid, uuid, public.user_role, public.appointment_status, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.replace_provider_availability_atomic(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_provider_availability_atomic(uuid, jsonb) TO service_role;

-- 8. Tighten least-privilege grants for authenticated role
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (username, full_name, phone, avatar_url, timezone) ON public.profiles TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.appointments FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.appointment_status_history FROM authenticated;
