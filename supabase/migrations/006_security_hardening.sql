-- QueueLess Security Hardening
-- Restricts SECURITY DEFINER transactional RPC execution to service_role only,
-- preventing direct client invocation via PostgREST /rest/v1/rpc/*.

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
