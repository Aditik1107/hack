-- ============================================================================
-- MeritIQ — Week 5, Step 2: Interview Management & Recruitment Tracking
-- File: supabase/migrations/009_meritiq_week5_interviews.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Extends interview_records with date/time/timezone/type/location/interviewer
--     and Google Calendar integration readiness columns.
--   * Safely expands applications.application_status, application_status_history,
--     and notifications.type CHECK constraints.
--   * Creates: interview_feedback, interview_status_history, interview_availability.
--   * Enforces strict RLS, slot-overlap conflict checks, immutable applicant
--     availability responses, and audited RPCs.
-- ============================================================================

-- ============================================================================
-- A. Extend public.interview_records cleanly
-- ============================================================================
ALTER TABLE public.interview_records
  ADD COLUMN IF NOT EXISTS interview_date DATE NULL,
  ADD COLUMN IF NOT EXISTS start_time TIME NULL,
  ADD COLUMN IF NOT EXISTS end_time TIME NULL,
  ADD COLUMN IF NOT EXISTS scheduled_end_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS interview_type TEXT NOT NULL DEFAULT 'Online',
  ADD COLUMN IF NOT EXISTS meeting_url_or_location TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS interviewer_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS interviewer_email TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS external_calendar_provider TEXT NULL,
  ADD COLUMN IF NOT EXISTS external_calendar_event_id TEXT NULL;

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  FOR v_constraint IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.interview_records'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%interview_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.interview_records DROP CONSTRAINT %I', v_constraint);
  END LOOP;

  ALTER TABLE public.interview_records
    ADD CONSTRAINT interview_records_interview_status_check
    CHECK (
      interview_status IN (
        'pending_outreach',
        'pending_scheduling',
        'scheduled',
        'confirmed',
        'reschedule_requested',
        'completed',
        'cancelled',
        'declined',
        'contacted',
        'interview_requested',
        'offer_extended'
      )
    );

  FOR v_constraint IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.interview_records'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%interview_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.interview_records DROP CONSTRAINT %I', v_constraint);
  END LOOP;

  ALTER TABLE public.interview_records
    ADD CONSTRAINT interview_records_interview_type_check
    CHECK (interview_type IN ('Online', 'In-person'));
END
$$;

CREATE INDEX IF NOT EXISTS idx_interview_records_scheduled_at
  ON public.interview_records (scheduled_at);

-- ============================================================================
-- B. Expand Recruitment Stages & Notifications cleanly
-- ============================================================================
ALTER TABLE public.application_status_history
  ADD COLUMN IF NOT EXISTS updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reason TEXT NOT NULL DEFAULT '';

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  FOR v_constraint IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.applications'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%application_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.applications DROP CONSTRAINT %I', v_constraint);
  END LOOP;

  ALTER TABLE public.applications
    ADD CONSTRAINT applications_application_status_check
    CHECK (
      application_status IN (
        'Applied',
        'Assignment Pending',
        'Assignment Submitted',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Shortlisted',
        'Awaiting Final Review',
        'Interview Scheduled',
        'Interview Completed',
        'Selected',
        'Not Selected'
      )
    );

  FOR v_constraint IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.application_status_history'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%new_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.application_status_history DROP CONSTRAINT %I', v_constraint);
  END LOOP;

  ALTER TABLE public.application_status_history
    ADD CONSTRAINT application_status_history_new_status_check
    CHECK (
      new_status IN (
        'Applied',
        'Assignment Pending',
        'Assignment Submitted',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Shortlisted',
        'Awaiting Final Review',
        'Interview Scheduled',
        'Interview Completed',
        'Selected',
        'Not Selected'
      )
    );

  FOR v_constraint IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%type%'
  LOOP
    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', v_constraint);
  END LOOP;

  ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_type_check
    CHECK (
      type IN (
        'application_submitted',
        'assignment_available',
        'deadline_reminder',
        'assignment_submitted',
        'status_changed',
        'interview_invitation',
        'interview_confirmed',
        'interview_reschedule_requested',
        'interview_cancelled',
        'interview_feedback_updated'
      )
    );
END
$$;

-- ============================================================================
-- C. New Tables: interview_feedback, interview_status_history, interview_availability
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.interview_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES public.interview_records(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  technical_knowledge INTEGER NOT NULL CHECK (technical_knowledge BETWEEN 1 AND 5),
  problem_solving INTEGER NOT NULL CHECK (problem_solving BETWEEN 1 AND 5),
  role_specific_skills INTEGER NOT NULL CHECK (role_specific_skills BETWEEN 1 AND 5),
  job_relevant_communication INTEGER NOT NULL CHECK (job_relevant_communication BETWEEN 1 AND 5),
  overall_assessment INTEGER NOT NULL CHECK (overall_assessment BETWEEN 1 AND 5),
  written_feedback TEXT NOT NULL DEFAULT '',
  recommendation TEXT NOT NULL
    CHECK (recommendation IN ('strong_select', 'select', 'hold', 'not_selected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_interview_feedback_reviewer UNIQUE (interview_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_interview_feedback_interview_id
  ON public.interview_feedback (interview_id);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_campaign_id
  ON public.interview_feedback (campaign_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_interview_feedback_updated_at'
      AND tgrelid = 'public.interview_feedback'::regclass
  ) THEN
    CREATE TRIGGER trg_interview_feedback_updated_at
      BEFORE UPDATE ON public.interview_feedback
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.interview_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES public.interview_records(id) ON DELETE CASCADE,
  previous_status TEXT NULL,
  new_status TEXT NOT NULL,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_status_history_interview_id
  ON public.interview_status_history (interview_id, changed_at DESC);

CREATE TABLE IF NOT EXISTS public.interview_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES public.interview_records(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  applicant_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  response_type TEXT NOT NULL
    CHECK (response_type IN ('confirm', 'reschedule_request', 'decline')),
  proposed_date DATE NULL,
  proposed_start_time TIME NULL,
  proposed_end_time TIME NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_availability_interview_id
  ON public.interview_availability (interview_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interview_availability_application_id
  ON public.interview_availability (application_id);

-- ============================================================================
-- D. Row Level Security (Strict Company / Applicant Boundaries)
-- ============================================================================
ALTER TABLE public.interview_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_availability ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- interview_feedback: ONLY owning company reviewers (zero applicant access)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_feedback'
      AND policyname = 'Companies manage shortlisted interview feedback'
  ) THEN
    CREATE POLICY "Companies manage shortlisted interview feedback"
      ON public.interview_feedback FOR ALL TO authenticated
      USING (public.can_company_reveal_candidate(campaign_id, application_id))
      WITH CHECK (
        reviewer_id = auth.uid()
        AND public.can_company_reveal_candidate(campaign_id, application_id)
      );
  END IF;

  -- interview_status_history: owning company OR owning applicant can read
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_status_history'
      AND policyname = 'Authorized parties read interview status history'
  ) THEN
    CREATE POLICY "Authorized parties read interview status history"
      ON public.interview_status_history FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.interview_records ir
          WHERE ir.id = interview_id
            AND (
              public.can_company_reveal_candidate(ir.campaign_id, ir.application_id)
              OR public.owns_application(ir.application_id)
            )
        )
      );
  END IF;

  -- interview_availability: applicants manage own responses, owning company reads
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_availability'
      AND policyname = 'Applicants read and insert own interview availability'
  ) THEN
    CREATE POLICY "Applicants read and insert own interview availability"
      ON public.interview_availability FOR SELECT TO authenticated
      USING (applicant_user_id = auth.uid() AND public.owns_application(application_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_availability'
      AND policyname = 'Companies read shortlisted interview availability'
  ) THEN
    CREATE POLICY "Companies read shortlisted interview availability"
      ON public.interview_availability FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.interview_records ir
          WHERE ir.id = interview_id
            AND public.can_company_reveal_candidate(ir.campaign_id, ir.application_id)
        )
      );
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE ON public.interview_feedback TO authenticated;
GRANT SELECT ON public.interview_status_history TO authenticated;
GRANT SELECT ON public.interview_availability TO authenticated;

-- ============================================================================
-- E. Trusted Interview Coordination & Recruitment Tracking RPCs
-- ============================================================================

-- 1. Company schedules (or reschedules) an interview for a locked shortlisted candidate
CREATE OR REPLACE FUNCTION public.schedule_company_interview(
  p_campaign_id UUID,
  p_application_id UUID,
  p_interview_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_scheduled_at TIMESTAMPTZ,
  p_scheduled_end_at TIMESTAMPTZ,
  p_timezone TEXT,
  p_interview_type TEXT,
  p_meeting_url_or_location TEXT,
  p_interviewer_name TEXT,
  p_interviewer_email TEXT DEFAULT '',
  p_instructions TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_applicant_id UUID;
  v_applicant_user_id UUID;
  v_app_status TEXT;
  v_job_title TEXT;
  v_company_name TEXT;
  v_prev_interview_status TEXT;
  v_record public.interview_records%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.can_company_reveal_candidate(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: candidate must belong to your locked campaign shortlist.';
  END IF;

  IF p_scheduled_end_at <= p_scheduled_at OR p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'Interview end time must be strictly after start time.';
  END IF;

  IF p_interview_type NOT IN ('Online', 'In-person') THEN
    RAISE EXCEPTION 'Interview type must be Online or In-person.';
  END IF;

  SELECT a.applicant_id, a.application_status, ap.user_id, hc.job_title, hc.company_name_snapshot
  INTO v_applicant_id, v_app_status, v_applicant_user_id, v_job_title, v_company_name
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  -- Check for conflicting active interview slots for the same applicant across campaigns
  IF EXISTS (
    SELECT 1
    FROM public.interview_records ir
    JOIN public.applications a ON a.id = ir.application_id
    WHERE a.applicant_id = v_applicant_id
      AND ir.application_id <> p_application_id
      AND ir.interview_status IN ('scheduled', 'confirmed', 'reschedule_requested', 'interview_requested')
      AND ir.scheduled_at IS NOT NULL
      AND ir.scheduled_end_at IS NOT NULL
      AND ir.scheduled_at < p_scheduled_end_at
      AND ir.scheduled_end_at > p_scheduled_at
  ) THEN
    RAISE EXCEPTION 'Scheduling conflict: candidate already has an overlapping interview slot during this time.';
  END IF;

  SELECT interview_status INTO v_prev_interview_status
  FROM public.interview_records
  WHERE application_id = p_application_id;

  INSERT INTO public.interview_records (
    campaign_id,
    application_id,
    interview_status,
    interview_date,
    start_time,
    end_time,
    scheduled_at,
    scheduled_end_at,
    timezone,
    interview_type,
    meeting_url_or_location,
    interviewer_name,
    interviewer_email,
    instructions,
    cancellation_reason
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    'scheduled',
    p_interview_date,
    p_start_time,
    p_end_time,
    p_scheduled_at,
    p_scheduled_end_at,
    COALESCE(NULLIF(trim(p_timezone), ''), 'UTC'),
    p_interview_type,
    COALESCE(p_meeting_url_or_location, ''),
    COALESCE(p_interviewer_name, ''),
    COALESCE(p_interviewer_email, ''),
    COALESCE(p_instructions, ''),
    ''
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    interview_status = 'scheduled',
    interview_date = EXCLUDED.interview_date,
    start_time = EXCLUDED.start_time,
    end_time = EXCLUDED.end_time,
    scheduled_at = EXCLUDED.scheduled_at,
    scheduled_end_at = EXCLUDED.scheduled_end_at,
    timezone = EXCLUDED.timezone,
    interview_type = EXCLUDED.interview_type,
    meeting_url_or_location = EXCLUDED.meeting_url_or_location,
    interviewer_name = EXCLUDED.interviewer_name,
    interviewer_email = EXCLUDED.interviewer_email,
    instructions = EXCLUDED.instructions,
    cancellation_reason = ''
  RETURNING * INTO v_record;

  INSERT INTO public.interview_status_history (
    interview_id,
    previous_status,
    new_status,
    updated_by,
    reason
  )
  VALUES (
    v_record.id,
    v_prev_interview_status,
    'scheduled',
    v_user_id,
    format('Scheduled %s interview on %s (%s - %s %s)', p_interview_type, p_interview_date, p_start_time, p_end_time, p_timezone)
  );

  IF v_app_status IS DISTINCT FROM 'Interview Scheduled' THEN
    UPDATE public.applications
    SET application_status = 'Interview Scheduled'
    WHERE id = p_application_id;

    INSERT INTO public.application_status_history (
      application_id,
      previous_status,
      new_status,
      updated_by,
      reason
    )
    VALUES (
      p_application_id,
      v_app_status,
      'Interview Scheduled',
      v_user_id,
      format('Interview scheduled with %s', COALESCE(NULLIF(trim(p_interviewer_name), ''), v_company_name))
    );
  END IF;

  IF v_applicant_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_applicant_user_id,
      p_application_id,
      p_campaign_id,
      'interview_invitation',
      'Interview Invitation',
      format('%s invited you to an %s interview for %s on %s.', v_company_name, p_interview_type, v_job_title, p_interview_date)
    );
  END IF;

  RETURN to_jsonb(v_record);
END;
$$;

-- 2. Company cancels an interview with reason & notifies applicant
CREATE OR REPLACE FUNCTION public.cancel_company_interview(
  p_interview_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_record public.interview_records%ROWTYPE;
  v_prev_status TEXT;
  v_applicant_user_id UUID;
  v_job_title TEXT;
  v_company_name TEXT;
BEGIN
  SELECT * INTO v_record FROM public.interview_records WHERE id = p_interview_id;
  IF v_record.id IS NULL OR NOT public.can_company_reveal_candidate(v_record.campaign_id, v_record.application_id) THEN
    RAISE EXCEPTION 'Unauthorized interview cancellation.';
  END IF;

  v_prev_status := v_record.interview_status;

  UPDATE public.interview_records
  SET
    interview_status = 'cancelled',
    cancellation_reason = COALESCE(NULLIF(trim(p_reason), ''), 'Cancelled by company')
  WHERE id = p_interview_id
  RETURNING * INTO v_record;

  INSERT INTO public.interview_status_history (
    interview_id,
    previous_status,
    new_status,
    updated_by,
    reason
  )
  VALUES (
    p_interview_id,
    v_prev_status,
    'cancelled',
    v_user_id,
    COALESCE(NULLIF(trim(p_reason), ''), 'Cancelled by hiring team')
  );

  SELECT ap.user_id, hc.job_title, hc.company_name_snapshot
  INTO v_applicant_user_id, v_job_title, v_company_name
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = v_record.application_id;

  IF v_applicant_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_applicant_user_id,
      v_record.application_id,
      v_record.campaign_id,
      'interview_cancelled',
      'Interview Cancelled',
      format('%s cancelled the scheduled interview for %s. Reason: %s', v_company_name, v_job_title, COALESCE(NULLIF(trim(p_reason), ''), 'Scheduling update'))
    );
  END IF;

  RETURN to_jsonb(v_record);
END;
$$;

-- 3. Applicant responds to invitation without directly altering company scheduling fields
CREATE OR REPLACE FUNCTION public.applicant_respond_to_interview(
  p_interview_id UUID,
  p_response_type TEXT,
  p_proposed_date DATE DEFAULT NULL,
  p_proposed_start_time TIME DEFAULT NULL,
  p_proposed_end_time TIME DEFAULT NULL,
  p_timezone TEXT DEFAULT 'UTC',
  p_reason TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_record public.interview_records%ROWTYPE;
  v_company_user_id UUID;
  v_job_title TEXT;
  v_anon_id TEXT;
  v_next_interview_status TEXT;
  v_notif_type TEXT;
  v_notif_title TEXT;
  v_notif_msg TEXT;
  v_avail_row public.interview_availability%ROWTYPE;
BEGIN
  SELECT * INTO v_record FROM public.interview_records WHERE id = p_interview_id;
  IF v_record.id IS NULL OR NOT public.owns_application(v_record.application_id) THEN
    RAISE EXCEPTION 'Unauthorized: interview invitation does not belong to you.';
  END IF;

  IF p_response_type NOT IN ('confirm', 'reschedule_request', 'decline') THEN
    RAISE EXCEPTION 'Invalid response type.';
  END IF;

  IF p_response_type = 'decline' AND char_length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Please provide a brief reason when declining an interview.';
  END IF;

  INSERT INTO public.interview_availability (
    interview_id,
    application_id,
    applicant_user_id,
    response_type,
    proposed_date,
    proposed_start_time,
    proposed_end_time,
    timezone,
    reason
  )
  VALUES (
    p_interview_id,
    v_record.application_id,
    v_user_id,
    p_response_type,
    p_proposed_date,
    p_proposed_start_time,
    p_proposed_end_time,
    COALESCE(NULLIF(trim(p_timezone), ''), 'UTC'),
    COALESCE(p_reason, '')
  )
  RETURNING * INTO v_avail_row;

  v_next_interview_status := CASE
    WHEN p_response_type = 'confirm' THEN 'confirmed'
    WHEN p_response_type = 'reschedule_request' THEN 'reschedule_requested'
    ELSE 'declined'
  END;

  UPDATE public.interview_records
  SET
    interview_status = v_next_interview_status,
    applicant_availability_note = CASE
      WHEN p_response_type = 'reschedule_request' THEN
        format('Requested reschedule (%s %s-%s %s): %s', COALESCE(p_proposed_date::TEXT, ''), COALESCE(p_proposed_start_time::TEXT, ''), COALESCE(p_proposed_end_time::TEXT, ''), COALESCE(p_timezone, ''), COALESCE(p_reason, ''))
      ELSE COALESCE(p_reason, applicant_availability_note)
    END
  WHERE id = p_interview_id;

  INSERT INTO public.interview_status_history (
    interview_id,
    previous_status,
    new_status,
    updated_by,
    reason
  )
  VALUES (
    p_interview_id,
    v_record.interview_status,
    v_next_interview_status,
    v_user_id,
    COALESCE(p_reason, p_response_type)
  );

  SELECT c.user_id, hc.job_title, a.anonymous_applicant_id
  INTO v_company_user_id, v_job_title, v_anon_id
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  JOIN public.companies c ON c.id = hc.company_id
  WHERE a.id = v_record.application_id;

  IF p_response_type = 'confirm' THEN
    v_notif_type := 'interview_confirmed';
    v_notif_title := 'Interview Confirmed';
    v_notif_msg := format('Shortlisted candidate (%s) confirmed interview attendance for %s.', v_anon_id, v_job_title);
  ELSIF p_response_type = 'reschedule_request' THEN
    v_notif_type := 'interview_reschedule_requested';
    v_notif_title := 'Reschedule Requested';
    v_notif_msg := format('Candidate (%s) requested a reschedule for %s.', v_anon_id, v_job_title);
  ELSE
    v_notif_type := 'interview_cancelled';
    v_notif_title := 'Interview Declined';
    v_notif_msg := format('Candidate (%s) declined the interview for %s.', v_anon_id, v_job_title);
  END IF;

  IF v_company_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (v_company_user_id, v_record.application_id, v_record.campaign_id, v_notif_type, v_notif_title, v_notif_msg);
  END IF;

  RETURN to_jsonb(v_avail_row);
END;
$$;

-- 4. Company submits structured rubric feedback & advances recruitment stage cleanly
CREATE OR REPLACE FUNCTION public.submit_interview_feedback_and_stage(
  p_interview_id UUID,
  p_technical_knowledge INTEGER,
  p_problem_solving INTEGER,
  p_role_specific_skills INTEGER,
  p_job_relevant_communication INTEGER,
  p_overall_assessment INTEGER,
  p_written_feedback TEXT,
  p_recommendation TEXT,
  p_next_application_status TEXT,
  p_status_reason TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_record public.interview_records%ROWTYPE;
  v_feedback public.interview_feedback%ROWTYPE;
  v_prev_app_status TEXT;
  v_applicant_user_id UUID;
  v_job_title TEXT;
  v_company_name TEXT;
BEGIN
  SELECT * INTO v_record FROM public.interview_records WHERE id = p_interview_id;
  IF v_record.id IS NULL OR NOT public.can_company_reveal_candidate(v_record.campaign_id, v_record.application_id) THEN
    RAISE EXCEPTION 'Unauthorized interview feedback submission.';
  END IF;

  IF p_next_application_status NOT IN ('Interview Completed', 'Selected', 'Not Selected') THEN
    RAISE EXCEPTION 'Invalid post-interview recruitment status.';
  END IF;

  INSERT INTO public.interview_feedback (
    interview_id,
    campaign_id,
    application_id,
    reviewer_id,
    technical_knowledge,
    problem_solving,
    role_specific_skills,
    job_relevant_communication,
    overall_assessment,
    written_feedback,
    recommendation
  )
  VALUES (
    p_interview_id,
    v_record.campaign_id,
    v_record.application_id,
    v_user_id,
    p_technical_knowledge,
    p_problem_solving,
    p_role_specific_skills,
    p_job_relevant_communication,
    p_overall_assessment,
    COALESCE(p_written_feedback, ''),
    p_recommendation
  )
  ON CONFLICT (interview_id, reviewer_id) DO UPDATE
  SET
    technical_knowledge = EXCLUDED.technical_knowledge,
    problem_solving = EXCLUDED.problem_solving,
    role_specific_skills = EXCLUDED.role_specific_skills,
    job_relevant_communication = EXCLUDED.job_relevant_communication,
    overall_assessment = EXCLUDED.overall_assessment,
    written_feedback = EXCLUDED.written_feedback,
    recommendation = EXCLUDED.recommendation
  RETURNING * INTO v_feedback;

  IF v_record.interview_status IS DISTINCT FROM 'completed' THEN
    UPDATE public.interview_records SET interview_status = 'completed' WHERE id = p_interview_id;
    INSERT INTO public.interview_status_history (
      interview_id,
      previous_status,
      new_status,
      updated_by,
      reason
    )
    VALUES (p_interview_id, v_record.interview_status, 'completed', v_user_id, 'Interview evaluation recorded');
  END IF;

  SELECT a.application_status, ap.user_id, hc.job_title, hc.company_name_snapshot
  INTO v_prev_app_status, v_applicant_user_id, v_job_title, v_company_name
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = v_record.application_id;

  IF v_prev_app_status IS DISTINCT FROM p_next_application_status THEN
    UPDATE public.applications
    SET application_status = p_next_application_status
    WHERE id = v_record.application_id;

    INSERT INTO public.application_status_history (
      application_id,
      previous_status,
      new_status,
      updated_by,
      reason
    )
    VALUES (
      v_record.application_id,
      v_prev_app_status,
      p_next_application_status,
      v_user_id,
      COALESCE(NULLIF(trim(p_status_reason), ''), format('Interview recommendation: %s', p_recommendation))
    );
  END IF;

  IF v_applicant_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_applicant_user_id,
      v_record.application_id,
      v_record.campaign_id,
      'interview_feedback_updated',
      'Recruitment Stage Updated',
      format('%s updated your application status for %s to %s.', v_company_name, v_job_title, p_next_application_status)
    );
  END IF;

  RETURN to_jsonb(v_feedback);
END;
$$;

-- 5. Company Interview Dashboard query (returns ONLY locked shortlisted candidates + interview/feedback)
CREATE OR REPLACE FUNCTION public.get_company_interviews()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rows JSONB := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL OR public.current_user_role() <> 'company' THEN
    RAISE EXCEPTION 'Company authentication required.';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'application_id', a.id,
        'campaign_id', hc.id,
        'job_title', hc.job_title,
        'department', hc.department,
        'anonymous_applicant_id', a.anonymous_applicant_id,
        'application_status', a.application_status,
        'candidate_name', ap.full_name,
        'candidate_email', u.email,
        'candidate_phone', ap.phone,
        'interview', CASE
          WHEN ir.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', ir.id,
            'interview_status', ir.interview_status,
            'interview_date', ir.interview_date,
            'start_time', ir.start_time,
            'end_time', ir.end_time,
            'scheduled_at', ir.scheduled_at,
            'scheduled_end_at', ir.scheduled_end_at,
            'timezone', ir.timezone,
            'interview_type', ir.interview_type,
            'meeting_url_or_location', ir.meeting_url_or_location,
            'interviewer_name', ir.interviewer_name,
            'interviewer_email', ir.interviewer_email,
            'instructions', ir.instructions,
            'cancellation_reason', ir.cancellation_reason,
            'applicant_availability_note', ir.applicant_availability_note,
            'external_calendar_provider', ir.external_calendar_provider
          )
        END,
        'feedback', (
          SELECT to_jsonb(fb)
          FROM public.interview_feedback fb
          WHERE fb.interview_id = ir.id
          ORDER BY fb.updated_at DESC
          LIMIT 1
        ),
        'availability_responses', COALESCE(
          (
            SELECT jsonb_agg(to_jsonb(ia) ORDER BY ia.created_at DESC)
            FROM public.interview_availability ia
            WHERE ia.interview_id = ir.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY COALESCE(ir.scheduled_at, a.applied_at) ASC
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  JOIN public.companies c ON c.id = hc.company_id
  JOIN public.shortlist_snapshots ss ON ss.campaign_id = hc.id AND ss.status = 'locked'
  JOIN public.shortlist_records sr ON sr.application_id = a.id AND sr.shortlist_status = 'locked'
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.users u ON u.id = ap.user_id
  LEFT JOIN public.interview_records ir ON ir.application_id = a.id
  WHERE c.user_id = v_user_id
    AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Not Selected');

  RETURN v_rows;
END;
$$;

-- 6. Applicant Interview & Full Recruitment Tracking query (strictly own records only)
CREATE OR REPLACE FUNCTION public.get_applicant_interviews()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rows JSONB := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL OR public.current_user_role() <> 'applicant' THEN
    RAISE EXCEPTION 'Applicant authentication required.';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'application_id', a.id,
        'campaign_id', hc.id,
        'anonymous_applicant_id', a.anonymous_applicant_id,
        'job_title', hc.job_title,
        'department', hc.department,
        'company_name', hc.company_name_snapshot,
        'application_status', a.application_status,
        'applied_at', a.applied_at,
        'interview', CASE
          WHEN ir.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', ir.id,
            'interview_status', ir.interview_status,
            'interview_date', ir.interview_date,
            'start_time', ir.start_time,
            'end_time', ir.end_time,
            'scheduled_at', ir.scheduled_at,
            'scheduled_end_at', ir.scheduled_end_at,
            'timezone', ir.timezone,
            'interview_type', ir.interview_type,
            'meeting_url_or_location', ir.meeting_url_or_location,
            'interviewer_name', ir.interviewer_name,
            'instructions', ir.instructions,
            'cancellation_reason', ir.cancellation_reason
          )
        END,
        'availability_responses', COALESCE(
          (
            SELECT jsonb_agg(to_jsonb(ia) ORDER BY ia.created_at DESC)
            FROM public.interview_availability ia
            WHERE ia.interview_id = ir.id
          ),
          '[]'::jsonb
        ),
        'status_history', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', ash.id,
                'previous_status', ash.previous_status,
                'new_status', ash.new_status,
                'reason', COALESCE(ash.reason, ''),
                'changed_at', ash.changed_at
              )
              ORDER BY ash.changed_at ASC
            )
            FROM public.application_status_history ash
            WHERE ash.application_id = a.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY COALESCE(ir.scheduled_at, a.applied_at) DESC
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  LEFT JOIN public.interview_records ir ON ir.application_id = a.id
  WHERE ap.user_id = v_user_id;

  RETURN v_rows;
END;
$$;

GRANT EXECUTE ON FUNCTION public.schedule_company_interview(UUID, UUID, DATE, TIME, TIME, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_company_interview(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.applicant_respond_to_interview(UUID, TEXT, DATE, TIME, TIME, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_interview_feedback_and_stage(UUID, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_interviews() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_applicant_interviews() TO authenticated;
