-- ============================================================================
-- MeritIQ Migration 022: Complete Google OAuth Profile Provisioning & Role Setup
-- 1. Updates handle_new_auth_user() to read Google OAuth metadata (name, picture/avatar_url)
-- 2. Adds a strictly guarded set_initial_oauth_role(p_role) RPC so brand-new
--    Google OAuth users can choose Applicant vs Company before onboarding.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_users_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (SELECT auth.role()) = 'authenticated'
     AND COALESCE(current_setting('meritiq.allow_initial_role_setup', TRUE), '') <> 'true'
  THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Cannot modify user id';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Account role cannot be modified by client requests';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Account status cannot be modified directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role TEXT;
  raw_role TEXT;
  preferred_roles TEXT[];
  display_name TEXT;
  oauth_avatar TEXT;
BEGIN
  raw_role := COALESCE(NEW.raw_user_meta_data->>'intended_role', NEW.raw_user_meta_data->>'role', 'applicant');
  IF raw_role = 'company' THEN
    assigned_role := 'company';
  ELSE
    assigned_role := 'applicant';
  END IF;

  display_name := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'recruiter_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'company_name', '')), ''),
    ''
  );

  oauth_avatar := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'picture', '')), ''),
    ''
  );

  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, display_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.users (id, role, email, account_status, onboarding_completed)
  VALUES (
    NEW.id,
    assigned_role,
    COALESCE(NEW.email, ''),
    CASE WHEN NEW.email_confirmed_at IS NOT NULL THEN 'active' ELSE 'pending_verification' END,
    FALSE
  )
  ON CONFLICT (id) DO NOTHING;

  IF assigned_role = 'applicant' THEN
    preferred_roles := CASE
      WHEN jsonb_typeof(NEW.raw_user_meta_data->'preferred_job_roles') = 'array' THEN
        ARRAY(SELECT jsonb_array_elements_text(NEW.raw_user_meta_data->'preferred_job_roles'))
      WHEN NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'preferred_job_role', '')), '') IS NOT NULL THEN
        ARRAY[trim(NEW.raw_user_meta_data->>'preferred_job_role')]
      ELSE
        '{}'::TEXT[]
    END;

    INSERT INTO public.applicant_profiles (
      user_id, full_name, phone, location, current_location, education, education_level,
      degree, specialization, college_name, bio, preferred_role, preferred_job_roles, avatar_url
    )
    VALUES (
      NEW.id,
      display_name,
      COALESCE(NEW.raw_user_meta_data->>'phone_number', NEW.raw_user_meta_data->>'phone', ''),
      COALESCE(NEW.raw_user_meta_data->>'current_location', NEW.raw_user_meta_data->>'location', ''),
      COALESCE(NEW.raw_user_meta_data->>'current_location', NEW.raw_user_meta_data->>'location', ''),
      COALESCE(NEW.raw_user_meta_data->>'education_level', NEW.raw_user_meta_data->>'education', ''),
      COALESCE(NEW.raw_user_meta_data->>'education_level', NEW.raw_user_meta_data->>'education', ''),
      COALESCE(NEW.raw_user_meta_data->>'degree', ''),
      COALESCE(NEW.raw_user_meta_data->>'specialization', ''),
      COALESCE(NEW.raw_user_meta_data->>'college_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'bio', ''),
      COALESCE(preferred_roles[1], ''),
      preferred_roles,
      oauth_avatar
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    INSERT INTO public.companies (
      user_id, company_name, industry, company_website, company_description,
      company_size, location, recruiter_name, recruiter_designation, official_email,
      contact_number, verification_status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'industry', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_website', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_description', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_size', ''),
      COALESCE(NEW.raw_user_meta_data->>'location', ''),
      COALESCE(
        NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'recruiter_name', '')), ''),
        display_name
      ),
      COALESCE(NEW.raw_user_meta_data->>'recruiter_designation', ''),
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'contact_number', ''),
      'pending'
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Strictly-guarded initial role selection for brand-new OAuth accounts (before onboarding)
CREATE OR REPLACE FUNCTION public.set_initial_oauth_role(p_role TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_current_role TEXT;
  v_onboarding_completed BOOLEAN;
  v_email TEXT;
  v_full_name TEXT;
  v_avatar TEXT := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_role NOT IN ('applicant', 'company') THEN
    RAISE EXCEPTION 'Invalid account role.';
  END IF;

  SELECT role, onboarding_completed, email
  INTO v_current_role, v_onboarding_completed, v_email
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF v_current_role IS NULL THEN
    RAISE EXCEPTION 'User account record not found.';
  END IF;

  IF v_current_role = p_role THEN
    RETURN v_current_role;
  END IF;

  -- Never allow switching roles once onboarding is finished or workspace records exist
  IF v_onboarding_completed THEN
    RAISE EXCEPTION 'Account role cannot be changed after onboarding is completed.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    WHERE ap.user_id = v_uid
  ) OR EXISTS (
    SELECT 1
    FROM public.hiring_campaigns hc
    JOIN public.companies c ON c.id = hc.company_id
    WHERE c.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Account role cannot be changed once workspace activity exists.';
  END IF;

  SELECT COALESCE(full_name, '') INTO v_full_name
  FROM public.profiles
  WHERE id = v_uid;

  SELECT COALESCE(avatar_url, '') INTO v_avatar
  FROM public.applicant_profiles
  WHERE user_id = v_uid;

  PERFORM set_config('meritiq.allow_initial_role_setup', 'true', TRUE);

  UPDATE public.users
  SET role = p_role
  WHERE id = v_uid;

  IF p_role = 'company' THEN
    DELETE FROM public.applicant_profiles WHERE user_id = v_uid;

    INSERT INTO public.companies (
      user_id, company_name, recruiter_name, official_email, verification_status
    )
    VALUES (
      v_uid,
      '',
      COALESCE(v_full_name, ''),
      COALESCE(v_email, ''),
      'pending'
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    DELETE FROM public.companies WHERE user_id = v_uid;

    INSERT INTO public.applicant_profiles (
      user_id, full_name, avatar_url
    )
    VALUES (
      v_uid,
      COALESCE(v_full_name, ''),
      COALESCE(v_avatar, '')
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN p_role;
END;
$$;

REVOKE ALL ON FUNCTION public.set_initial_oauth_role(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_initial_oauth_role(TEXT) TO authenticated;
