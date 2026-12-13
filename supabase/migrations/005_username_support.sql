-- QueueLess Username Support on Profiles
-- Adds unique case-insensitive username support and updates handle_new_user()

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
