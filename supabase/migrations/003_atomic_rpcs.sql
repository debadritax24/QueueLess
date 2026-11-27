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
