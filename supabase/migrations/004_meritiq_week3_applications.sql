-- ============================================================================
-- MeritIQ — Week 3, Step 2: Applications, Submissions, Status History & Blind RLS
-- File: supabase/migrations/004_meritiq_week3_applications.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Does NOT drop existing tables, data, triggers, or policies.
--   * Creates: applications, assignment_submissions, application_status_history,
--     notifications.
--   * Enforces strict blind-hiring separation:
--       - Companies NEVER get SELECT access to public.applications.applicant_id
--         or any applicant identity/contact/college columns.
--       - Companies interact ONLY via SECURITY DEFINER blind RPCs returning
--         campaign-specific anonymous_applicant_id and submission artifacts.
--   * Configures private Storage bucket 'assignment-submissions' keyed by
--     application_id (no user UUID or PII in storage paths).
-- ============================================================================

-- Optional campaign flag for explicit resubmission permission (defaults FALSE)
ALTER TABLE public.hiring_campaigns
  ADD COLUMN IF NOT EXISTS allow_resubmission BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- A. public.applications (Identity mapping strictly private from companies)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  anonymous_applicant_id TEXT NOT NULL,
  application_status TEXT NOT NULL DEFAULT 'Applied'
    CHECK (
      application_status IN (
        'Applied',
        'Assignment Pending',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Selected'
      )
    ),
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_applications_campaign_applicant UNIQUE (campaign_id, applicant_id),
  CONSTRAINT uq_applications_campaign_anonymous UNIQUE (campaign_id, anonymous_applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_campaign_id
  ON public.applications (campaign_id);
CREATE INDEX IF NOT EXISTS idx_applications_applicant_id
  ON public.applications (applicant_id);
CREATE INDEX IF NOT EXISTS idx_applications_status
  ON public.applications (application_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applications_updated_at' AND tgrelid = 'public.applications'::regclass
  ) THEN
    CREATE TRIGGER trg_applications_updated_at
      BEFORE UPDATE ON public.applications
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- B. public.assignment_submissions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  submission_text TEXT NOT NULL DEFAULT '',
  file_path TEXT NULL,
  file_name TEXT NULL,
  file_size_bytes BIGINT NULL CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  submission_url TEXT NULL,
  submission_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (submission_status IN ('draft', 'submitted')),
  integrity_signals JSONB NOT NULL DEFAULT '{
    "tab_switches": 0,
    "submission_attempts": 0,
    "active_editing_seconds": 0,
    "disclosure_acknowledged": false
  }'::jsonb,
  submitted_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_application_id
  ON public.assignment_submissions (application_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_status
  ON public.assignment_submissions (submission_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_assignment_submissions_updated_at' AND tgrelid = 'public.assignment_submissions'::regclass
  ) THEN
    CREATE TRIGGER trg_assignment_submissions_updated_at
      BEFORE UPDATE ON public.assignment_submissions
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- Lock final submission edits unless campaign explicitly allows resubmission
CREATE OR REPLACE FUNCTION public.guard_final_assignment_submission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  campaign_allows_resub BOOLEAN := FALSE;
BEGIN
  IF auth.role() = 'authenticated' AND TG_OP = 'UPDATE' AND OLD.submission_status = 'submitted' THEN
    SELECT COALESCE(hc.allow_resubmission, FALSE)
    INTO campaign_allows_resub
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    WHERE a.id = NEW.application_id;

    IF NOT campaign_allows_resub THEN
      RAISE EXCEPTION 'Assignment already submitted and locked for blind evaluation.';
    END IF;
  END IF;

  IF NEW.submission_status = 'submitted' AND (TG_OP = 'INSERT' OR OLD.submission_status IS DISTINCT FROM 'submitted' OR NEW.submitted_at IS NULL) THEN
    NEW.submitted_at := NOW();
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_final_assignment_submission' AND tgrelid = 'public.assignment_submissions'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_final_assignment_submission
      BEFORE INSERT OR UPDATE ON public.assignment_submissions
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_final_assignment_submission();
  END IF;
END
$$;

-- ============================================================================
-- C. public.application_status_history
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  previous_status TEXT NULL,
  new_status TEXT NOT NULL
    CHECK (
      new_status IN (
        'Applied',
        'Assignment Pending',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Selected'
      )
    ),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_status_history_application_id
  ON public.application_status_history (application_id, changed_at DESC);

-- ============================================================================
-- D. public.notifications (In-app notifications only; zero automated emails)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  application_id UUID NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  type TEXT NOT NULL
    CHECK (
      type IN (
        'application_submitted',
        'assignment_available',
        'deadline_reminder',
        'assignment_submitted',
        'status_changed'
      )
    ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON public.notifications (user_id, is_read) WHERE is_read = FALSE;

-- ============================================================================
-- E. Security Helpers & Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.owns_application(app_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    JOIN public.users u ON u.id = ap.user_id
    WHERE a.id = app_uuid
      AND ap.user_id = auth.uid()
      AND u.role = 'applicant'
  );
$$;

CREATE OR REPLACE FUNCTION public.company_owns_application_campaign(app_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    JOIN public.companies c ON c.id = hc.company_id
    JOIN public.users u ON u.id = c.user_id
    WHERE a.id = app_uuid
      AND c.user_id = auth.uid()
      AND u.role = 'company'
  );
$$;

DO $$
BEGIN
  -- applications: applicants can ONLY view their own applications (mutations go via RPC)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'applications' AND policyname = 'Applicants read own applications'
  ) THEN
    CREATE POLICY "Applicants read own applications"
      ON public.applications FOR SELECT TO authenticated
      USING (public.owns_applicant_profile(applicant_id));
  END IF;

  -- assignment_submissions: owning applicant can read/insert/update own drafts
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'assignment_submissions' AND policyname = 'Applicants manage own submissions'
  ) THEN
    CREATE POLICY "Applicants manage own submissions"
      ON public.assignment_submissions FOR ALL TO authenticated
      USING (public.owns_application(application_id))
      WITH CHECK (public.owns_application(application_id));
  END IF;

  -- application_status_history: owning applicant can read own status history
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'application_status_history' AND policyname = 'Applicants read own status history'
  ) THEN
    CREATE POLICY "Applicants read own status history"
      ON public.application_status_history FOR SELECT TO authenticated
      USING (public.owns_application(application_id));
  END IF;

  -- notifications: owning user can read and mark own notifications as read
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'Users read own notifications'
  ) THEN
    CREATE POLICY "Users read own notifications"
      ON public.notifications FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'Users update own notifications'
  ) THEN
    CREATE POLICY "Users update own notifications"
      ON public.notifications FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;

-- Least-privilege table grants (companies NEVER get direct SELECT on public.applications!)
GRANT SELECT ON public.applications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.assignment_submissions TO authenticated;
GRANT SELECT ON public.application_status_history TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

-- ============================================================================
-- F. Trusted Server-Side RPCs (Blind Hiring Enforcement)
-- ============================================================================

-- 1. Applicant applies to a published open campaign -> generates unique per-campaign anonymous ID
CREATE OR REPLACE FUNCTION public.apply_to_campaign(p_campaign_id UUID)
RETURNS TABLE (
  application_id UUID,
  campaign_id UUID,
  anonymous_applicant_id TEXT,
  application_status TEXT,
  applied_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_role TEXT;
  v_applicant_id UUID;
  v_campaign RECORD;
  v_has_assignment BOOLEAN := FALSE;
  v_initial_status TEXT := 'Applied';
  v_anon_id TEXT;
  v_attempts INTEGER := 0;
  v_app_id UUID;
  v_applied_at TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to apply.';
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = v_user_id;
  IF v_role IS DISTINCT FROM 'applicant' THEN
    RAISE EXCEPTION 'Only applicant accounts can apply to hiring campaigns.';
  END IF;

  SELECT id INTO v_applicant_id
  FROM public.applicant_profiles
  WHERE user_id = v_user_id;

  IF v_applicant_id IS NULL THEN
    RAISE EXCEPTION 'Complete your applicant profile before applying.';
  END IF;

  SELECT hc.id, hc.job_title, hc.company_name_snapshot, hc.status, hc.application_deadline
  INTO v_campaign
  FROM public.hiring_campaigns hc
  WHERE hc.id = p_campaign_id;

  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'Hiring campaign not found.';
  END IF;

  IF v_campaign.status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'This hiring campaign is not currently open for applications.';
  END IF;

  IF v_campaign.application_deadline IS NOT NULL AND v_campaign.application_deadline < CURRENT_DATE THEN
    RAISE EXCEPTION 'The application deadline for this campaign has passed.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.applications a
    WHERE a.campaign_id = p_campaign_id AND a.applicant_id = v_applicant_id
  ) THEN
    RAISE EXCEPTION 'You have already applied to this campaign.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.campaign_assignments ca
    WHERE ca.campaign_id = p_campaign_id
      AND (char_length(trim(ca.assignment_title)) > 0 OR char_length(trim(ca.instructions)) > 0)
  ) INTO v_has_assignment;

  v_initial_status := CASE WHEN v_has_assignment THEN 'Assignment Pending' ELSE 'Applied' END;

  -- Generate distinct, non-correlatable anonymous ID scoped strictly to this campaign
  LOOP
    v_attempts := v_attempts + 1;
    v_anon_id := 'MI-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.campaign_id = p_campaign_id AND a.anonymous_applicant_id = v_anon_id
    ) OR v_attempts > 10;
  END LOOP;

  INSERT INTO public.applications (
    campaign_id,
    applicant_id,
    anonymous_applicant_id,
    application_status
  )
  VALUES (
    p_campaign_id,
    v_applicant_id,
    v_anon_id,
    v_initial_status
  )
  RETURNING id, public.applications.applied_at
  INTO v_app_id, v_applied_at;

  -- Create status audit trail
  INSERT INTO public.application_status_history (application_id, previous_status, new_status)
  VALUES (v_app_id, NULL, 'Applied');

  IF v_initial_status = 'Assignment Pending' THEN
    INSERT INTO public.application_status_history (application_id, previous_status, new_status)
    VALUES (v_app_id, 'Applied', 'Assignment Pending');
  END IF;

  -- Pre-initialize empty draft workspace if practical assignment exists
  INSERT INTO public.assignment_submissions (application_id, submission_status)
  VALUES (v_app_id, 'draft')
  ON CONFLICT (application_id) DO NOTHING;

  -- Create in-app notifications for the applicant
  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (
    v_user_id,
    v_app_id,
    p_campaign_id,
    'application_submitted',
    'Application Confirmed',
    format('You applied to %s (%s) with anonymous candidate ID %s.', v_campaign.job_title, v_campaign.company_name_snapshot, v_anon_id)
  );

  IF v_has_assignment THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_user_id,
      v_app_id,
      p_campaign_id,
      'assignment_available',
      'Practical Assignment Ready',
      format('Your practical assignment for %s is now unlocked in the Assignment Workspace.', v_campaign.job_title)
    );
  END IF;

  RETURN QUERY SELECT v_app_id, p_campaign_id, v_anon_id, v_initial_status, v_applied_at;
END;
$$;

-- 2. Applicant submits final assignment -> locks submission, updates application status & logs history
CREATE OR REPLACE FUNCTION public.submit_assignment_final(
  p_application_id UUID,
  p_submission_text TEXT,
  p_file_path TEXT,
  p_file_name TEXT,
  p_file_size_bytes BIGINT,
  p_submission_url TEXT,
  p_integrity_signals JSONB
)
RETURNS TABLE (
  submission_id UUID,
  application_id UUID,
  submitted_at TIMESTAMPTZ,
  application_status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_app RECORD;
  v_sub_id UUID;
  v_submitted_at TIMESTAMPTZ;
  v_campaign_title TEXT;
  v_allows_resub BOOLEAN := FALSE;
  v_existing_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_application(p_application_id) THEN
    RAISE EXCEPTION 'You are not authorized to submit for this application.';
  END IF;

  SELECT a.id, a.campaign_id, a.application_status, hc.job_title,
         COALESCE(hc.allow_resubmission, FALSE) AS allow_resubmission
  INTO v_app
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  v_campaign_title := v_app.job_title;
  v_allows_resub := v_app.allow_resubmission;

  SELECT submission_status INTO v_existing_status
  FROM public.assignment_submissions
  WHERE public.assignment_submissions.application_id = p_application_id;

  IF v_existing_status = 'submitted' AND NOT v_allows_resub THEN
    RAISE EXCEPTION 'This assignment has already been finalized and locked.';
  END IF;

  INSERT INTO public.assignment_submissions (
    application_id,
    submission_text,
    file_path,
    file_name,
    file_size_bytes,
    submission_url,
    submission_status,
    integrity_signals,
    submitted_at
  )
  VALUES (
    p_application_id,
    COALESCE(p_submission_text, ''),
    NULLIF(trim(COALESCE(p_file_path, '')), ''),
    NULLIF(trim(COALESCE(p_file_name, '')), ''),
    p_file_size_bytes,
    NULLIF(trim(COALESCE(p_submission_url, '')), ''),
    'submitted',
    COALESCE(p_integrity_signals, '{}'::jsonb),
    NOW()
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    submission_text = EXCLUDED.submission_text,
    file_path = EXCLUDED.file_path,
    file_name = EXCLUDED.file_name,
    file_size_bytes = EXCLUDED.file_size_bytes,
    submission_url = EXCLUDED.submission_url,
    submission_status = 'submitted',
    integrity_signals = EXCLUDED.integrity_signals,
    submitted_at = NOW()
  RETURNING id, public.assignment_submissions.submitted_at
  INTO v_sub_id, v_submitted_at;

  IF v_app.application_status IS DISTINCT FROM 'Submitted' THEN
    UPDATE public.applications
    SET application_status = 'Submitted'
    WHERE id = p_application_id;

    INSERT INTO public.application_status_history (application_id, previous_status, new_status)
    VALUES (p_application_id, v_app.application_status, 'Submitted');
  END IF;

  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (
    v_user_id,
    p_application_id,
    v_app.campaign_id,
    'assignment_submitted',
    'Assignment Submitted Successfully',
    format('Your practical assignment submission for %s has been locked and timestamped.', v_campaign_title)
  );

  RETURN QUERY SELECT v_sub_id, p_application_id, v_submitted_at, 'Submitted'::TEXT;
END;
$$;

-- 3. Company-facing strictly anonymous application + submission query
--    NEVER returns applicant_id, user_id, name, email, phone, or college_name.
CREATE OR REPLACE FUNCTION public.get_company_blind_applications()
RETURNS TABLE (
  application_id UUID,
  campaign_id UUID,
  job_title TEXT,
  department TEXT,
  anonymous_applicant_id TEXT,
  application_status TEXT,
  applied_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  submission_id UUID,
  submission_text TEXT,
  file_path TEXT,
  file_name TEXT,
  file_size_bytes BIGINT,
  submission_url TEXT,
  submission_status TEXT,
  integrity_signals JSONB,
  submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_role TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = v_user_id;
  IF v_role IS DISTINCT FROM 'company' THEN
    RAISE EXCEPTION 'Company authorization required.';
  END IF;

  RETURN QUERY
  SELECT
    a.id AS application_id,
    a.campaign_id,
    hc.job_title,
    hc.department,
    a.anonymous_applicant_id,
    a.application_status,
    a.applied_at,
    a.updated_at,
    s.id AS submission_id,
    COALESCE(s.submission_text, '') AS submission_text,
    s.file_path,
    s.file_name,
    s.file_size_bytes,
    s.submission_url,
    COALESCE(s.submission_status, 'draft') AS submission_status,
    COALESCE(s.integrity_signals, '{}'::jsonb) AS integrity_signals,
    s.submitted_at
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  JOIN public.companies c ON c.id = hc.company_id
  LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
  WHERE c.user_id = v_user_id
  ORDER BY COALESCE(s.submitted_at, a.applied_at) DESC;
END;
$$;

-- 4. Company updates anonymous application status -> logs history & notifies applicant
CREATE OR REPLACE FUNCTION public.company_update_application_status(
  p_application_id UUID,
  p_new_status TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_status TEXT;
  v_applicant_user_id UUID;
  v_campaign_id UUID;
  v_job_title TEXT;
BEGIN
  IF NOT public.company_owns_application_campaign(p_application_id) THEN
    RAISE EXCEPTION 'You are not authorized to update this application.';
  END IF;

  IF p_new_status NOT IN ('Under Review', 'Shortlisted', 'Not Selected', 'Submitted') THEN
    RAISE EXCEPTION 'Invalid status transition.';
  END IF;

  SELECT a.application_status, a.campaign_id, ap.user_id, hc.job_title
  INTO v_prev_status, v_campaign_id, v_applicant_user_id, v_job_title
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  IF v_prev_status = p_new_status THEN
    RETURN p_new_status;
  END IF;

  UPDATE public.applications
  SET application_status = p_new_status
  WHERE id = p_application_id;

  INSERT INTO public.application_status_history (application_id, previous_status, new_status)
  VALUES (p_application_id, v_prev_status, p_new_status);

  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (
    v_applicant_user_id,
    p_application_id,
    v_campaign_id,
    'status_changed',
    'Application Status Updated',
    format('Your application status for %s changed from %s to %s.', v_job_title, v_prev_status, p_new_status)
  );

  RETURN p_new_status;
END;
$$;

GRANT EXECUTE ON FUNCTION public.owns_application(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_owns_application_campaign(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_to_campaign(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_assignment_final(UUID, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_blind_applications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_update_application_status(UUID, TEXT) TO authenticated;

-- ============================================================================
-- G. Private Storage Bucket: assignment-submissions
--    Paths follow: {application_id}/{timestamp}-{safeName} (NO user UUID or PII)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'assignment-submissions',
  'assignment-submissions',
  FALSE,
  15728640, -- 15 MB
  ARRAY[
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/json',
    'application/octet-stream'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 15728640;

CREATE OR REPLACE FUNCTION public.can_access_submission_object(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder TEXT;
  v_app_id UUID;
BEGIN
  v_folder := (storage.foldername(object_name))[1];
  IF v_folder IS NULL OR v_folder !~ '^[0-9a-fA-F-]{36}$' THEN
    RETURN FALSE;
  END IF;

  v_app_id := v_folder::UUID;
  RETURN public.owns_application(v_app_id)
      OR public.company_owns_application_campaign(v_app_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_upload_submission_object(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder TEXT;
  v_app_id UUID;
BEGIN
  v_folder := (storage.foldername(object_name))[1];
  IF v_folder IS NULL OR v_folder !~ '^[0-9a-fA-F-]{36}$' THEN
    RETURN FALSE;
  END IF;

  v_app_id := v_folder::UUID;
  RETURN public.owns_application(v_app_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_access_submission_object(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_upload_submission_object(TEXT) TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants upload own assignment submissions'
  ) THEN
    CREATE POLICY "Applicants upload own assignment submissions"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'assignment-submissions'
        AND public.can_upload_submission_object(name)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants update or delete own assignment submissions'
  ) THEN
    CREATE POLICY "Applicants update or delete own assignment submissions"
      ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'assignment-submissions'
        AND public.can_upload_submission_object(name)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authorized parties read assignment submissions'
  ) THEN
    CREATE POLICY "Authorized parties read assignment submissions"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'assignment-submissions'
        AND public.can_access_submission_object(name)
      );
  END IF;
END
$$;
