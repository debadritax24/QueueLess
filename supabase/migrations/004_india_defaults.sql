-- QueueLess India Localization Defaults
-- Updates default timezone to Asia/Kolkata (IST) and default currency to INR

ALTER TABLE public.profiles
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

ALTER TABLE public.service_providers
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

ALTER TABLE public.services
  ALTER COLUMN currency SET DEFAULT 'INR';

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
    COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'timezone', '')), ''), 'Asia/Kolkata')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
