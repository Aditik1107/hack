-- ============================================================================
-- MeritIQ — Week 5: Secure Applicant Identity Reveal, Audit Logs & Interviews
-- File: supabase/migrations/008_meritiq_week5_identity_reveal.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Creates: identity_access_logs, interview_records.
--   * Enforces 5 strict identity-reveal conditions inside SECURITY DEFINER RPCs:
--       1. Authenticated company user belonging to owning company
--       2. Campaign belongs to requesting company
--       3. Campaign is in valid post-shortlisting state ('published' or 'closed')
--       4. Shortlist snapshot has status = 'locked'
--       5. Requested applicant is a locked shortlisted member of that campaign
--   * Adds authorized shortlisted resume object read policy on 'applicant-resumes'.
--   * Makes identity_access_logs append-only (no client UPDATE/DELETE).
-- ============================================================================

-- ============================================================================
-- A. public.identity_access_logs (Append-Only Audit Trail)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.identity_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  action TEXT NOT NULL
    CHECK (
      action IN (
        'list_revealed',
        'view_profile',
        'download_resume',
        'copy_contact',
        'update_interview_status'
      )
    ),
  purpose TEXT NOT NULL DEFAULT 'post_shortlist_interview_coordination',
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_identity_access_logs_campaign_id
  ON public.identity_access_logs (campaign_id, accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_identity_access_logs_application_id
  ON public.identity_access_logs (application_id, accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_identity_access_logs_company_user_id
  ON public.identity_access_logs (company_user_id);

-- Prevent ordinary users from updating or deleting audit logs
CREATE OR REPLACE FUNCTION public.guard_immutable_identity_access_logs()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Identity access audit logs are immutable and cannot be modified or deleted.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_immutable_identity_access_logs'
      AND tgrelid = 'public.identity_access_logs'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_immutable_identity_access_logs
      BEFORE UPDATE OR DELETE ON public.identity_access_logs
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_immutable_identity_access_logs();
  END IF;
END
$$;

-- ============================================================================
-- B. public.interview_records
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.interview_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  interview_status TEXT NOT NULL DEFAULT 'pending_outreach'
    CHECK (
      interview_status IN (
        'pending_outreach',
        'contacted',
        'interview_requested',
        'scheduled',
        'completed',
        'offer_extended',
        'declined'
      )
    ),
  scheduled_at TIMESTAMPTZ NULL,
  interviewer_notes TEXT NOT NULL DEFAULT '',
  applicant_availability_note TEXT NOT NULL DEFAULT '',
  applicant_ready_for_interview BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_records_campaign_id
  ON public.interview_records (campaign_id);
CREATE INDEX IF NOT EXISTS idx_interview_records_application_id
  ON public.interview_records (application_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_interview_records_updated_at'
      AND tgrelid = 'public.interview_records'::regclass
  ) THEN
    CREATE TRIGGER trg_interview_records_updated_at
      BEFORE UPDATE ON public.interview_records
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- Guard applicant updates on interview_records so applicants cannot change company fields
CREATE OR REPLACE FUNCTION public.guard_applicant_interview_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND public.current_user_role() = 'applicant' THEN
    IF NEW.interview_status IS DISTINCT FROM OLD.interview_status
      OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at
      OR NEW.interviewer_notes IS DISTINCT FROM OLD.interviewer_notes
      OR NEW.campaign_id IS DISTINCT FROM OLD.campaign_id
      OR NEW.application_id IS DISTINCT FROM OLD.application_id
    THEN
      RAISE EXCEPTION 'Applicants may only update interview availability fields.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_applicant_interview_update'
      AND tgrelid = 'public.interview_records'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_applicant_interview_update
      BEFORE UPDATE ON public.interview_records
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_applicant_interview_update();
  END IF;
END
$$;

-- ============================================================================
-- C. Core 5-Condition Reveal Authorization Helpers & RLS
-- ============================================================================
ALTER TABLE public.identity_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_records ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_company_reveal_candidate(
  p_campaign_id UUID,
  p_application_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.hiring_campaigns hc
    JOIN public.shortlist_snapshots ss
      ON ss.campaign_id = hc.id AND ss.status = 'locked'
    JOIN public.applications a
      ON a.id = p_application_id
     AND a.campaign_id = hc.id
     AND a.application_status = 'Shortlisted'
    JOIN public.shortlist_records sr
      ON sr.application_id = a.id
     AND sr.campaign_id = hc.id
     AND sr.shortlist_status = 'locked'
    WHERE hc.id = p_campaign_id
      AND hc.status IN ('published', 'closed')
      AND public.owns_campaign(hc.id)
  );
$$;

CREATE OR REPLACE FUNCTION public.company_can_read_shortlisted_resume(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applicant_resumes ar
    JOIN public.applications a ON a.applicant_id = ar.applicant_id
    WHERE (ar.storage_path = object_name OR ar.file_path = object_name)
      AND public.can_company_reveal_candidate(a.campaign_id, a.id)
  );
$$;

GRANT EXECUTE ON FUNCTION public.can_company_reveal_candidate(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_can_read_shortlisted_resume(TEXT) TO authenticated;

DO $$
BEGIN
  -- identity_access_logs: owning company can ONLY read its own campaign logs
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'identity_access_logs'
      AND policyname = 'Companies read own identity access logs'
  ) THEN
    CREATE POLICY "Companies read own identity access logs"
      ON public.identity_access_logs FOR SELECT TO authenticated
      USING (public.owns_campaign(campaign_id));
  END IF;

  -- interview_records: company reads/manages ONLY shortlisted locked candidates
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_records'
      AND policyname = 'Companies manage shortlisted interview records'
  ) THEN
    CREATE POLICY "Companies manage shortlisted interview records"
      ON public.interview_records FOR ALL TO authenticated
      USING (public.can_company_reveal_candidate(campaign_id, application_id))
      WITH CHECK (public.can_company_reveal_candidate(campaign_id, application_id));
  END IF;

  -- interview_records: shortlisted applicant reads own record
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_records'
      AND policyname = 'Applicants read own interview records'
  ) THEN
    CREATE POLICY "Applicants read own interview records"
      ON public.interview_records FOR SELECT TO authenticated
      USING (public.owns_application(application_id));
  END IF;

  -- Storage RLS: companies can read shortlisted applicant resume ONLY after shortlist lock
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Companies read locked shortlisted resumes'
  ) THEN
    CREATE POLICY "Companies read locked shortlisted resumes"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'applicant-resumes'
        AND public.current_user_role() = 'company'
        AND public.company_can_read_shortlisted_resume(name)
      );
  END IF;
END
$$;

GRANT SELECT ON public.identity_access_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.interview_records TO authenticated;

-- ============================================================================
-- D. Trusted Server-Side Identity Reveal & Interview Coordination RPCs
-- ============================================================================

-- 1. Returns full identity details strictly for locked shortlisted candidates of p_campaign_id
--    Logs 'list_revealed' into identity_access_logs for every revealed application.
CREATE OR REPLACE FUNCTION public.get_shortlisted_campaign_candidates(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_campaign RECORD;
  v_locked_snapshot RECORD;
  v_items JSONB := '[]'::jsonb;
  v_row RECORD;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized: company ownership required for identity reveal.';
  END IF;

  SELECT id, job_title, department, status
  INTO v_campaign
  FROM public.hiring_campaigns
  WHERE id = p_campaign_id;

  IF v_campaign.id IS NULL OR v_campaign.status NOT IN ('published', 'closed') THEN
    RAISE EXCEPTION 'Campaign is not in a valid post-shortlisting state.';
  END IF;

  SELECT id, finalized_at, ranking_config_version
  INTO v_locked_snapshot
  FROM public.shortlist_snapshots
  WHERE campaign_id = p_campaign_id AND status = 'locked'
  LIMIT 1;

  IF v_locked_snapshot.id IS NULL THEN
    RAISE EXCEPTION 'Identity reveal blocked: shortlist has not been finalized and locked yet.';
  END IF;

  FOR v_row IN
    SELECT
      a.id AS application_id,
      a.anonymous_applicant_id,
      a.applied_at,
      ap.id AS applicant_profile_id,
      ap.full_name,
      u.email,
      ap.phone,
      COALESCE(NULLIF(trim(ap.current_location), ''), ap.location, '') AS location,
      COALESCE(NULLIF(trim(ap.education_level), ''), ap.education, '') AS education_level,
      ap.degree,
      ap.specialization,
      ap.college_name,
      ap.graduation_year,
      ap.experience_level,
      ap.bio,
      cr.ranking_position,
      cr.overall_score,
      cr.score_breakdown,
      ir.interview_status,
      ir.scheduled_at,
      ir.interviewer_notes,
      ir.applicant_availability_note,
      ir.applicant_ready_for_interview
    FROM public.applications a
    JOIN public.shortlist_records sr
      ON sr.application_id = a.id
     AND sr.campaign_id = p_campaign_id
     AND sr.shortlist_status = 'locked'
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    JOIN public.users u ON u.id = ap.user_id
    LEFT JOIN public.candidate_rankings cr ON cr.application_id = a.id
    LEFT JOIN public.interview_records ir ON ir.application_id = a.id
    WHERE a.campaign_id = p_campaign_id
      AND a.application_status = 'Shortlisted'
    ORDER BY cr.ranking_position ASC NULLS LAST, a.applied_at ASC
  LOOP
    -- Append immutable audit log for revealed candidate
    INSERT INTO public.identity_access_logs (
      company_user_id,
      campaign_id,
      application_id,
      action,
      purpose
    )
    VALUES (
      v_user_id,
      p_campaign_id,
      v_row.application_id,
      'list_revealed',
      'post_shortlist_interview_coordination'
    );

    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'application_id', v_row.application_id,
        'campaign_id', p_campaign_id,
        'anonymous_applicant_id', v_row.anonymous_applicant_id,
        'applied_at', v_row.applied_at,
        'full_name', v_row.full_name,
        'email', v_row.email,
        'phone', v_row.phone,
        'location', v_row.location,
        'education_level', v_row.education_level,
        'degree', v_row.degree,
        'specialization', v_row.specialization,
        'college_name', v_row.college_name,
        'graduation_year', v_row.graduation_year,
        'experience_level', v_row.experience_level,
        'bio', v_row.bio,
        'ranking_position', v_row.ranking_position,
        'overall_score', v_row.overall_score,
        'score_breakdown', COALESCE(v_row.score_breakdown, '{}'::jsonb),
        'interview_status', COALESCE(v_row.interview_status, 'pending_outreach'),
        'scheduled_at', v_row.scheduled_at,
        'interviewer_notes', COALESCE(v_row.interviewer_notes, ''),
        'applicant_availability_note', COALESCE(v_row.applicant_availability_note, ''),
        'applicant_ready_for_interview', COALESCE(v_row.applicant_ready_for_interview, TRUE),
        'skills', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'skill_name', sk.skill_name,
                'proficiency_level', sk.proficiency_level,
                'years_of_experience', sk.years_of_experience
              )
            )
            FROM public.applicant_skills sk
            WHERE sk.applicant_id = v_row.applicant_profile_id
          ),
          '[]'::jsonb
        ),
        'projects', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'project_title', pr.project_title,
                'description', COALESCE(NULLIF(trim(pr.project_description), ''), pr.description, ''),
                'technologies', pr.technologies,
                'project_url', pr.project_url,
                'github_url', pr.github_url
              )
            )
            FROM public.applicant_projects pr
            WHERE pr.applicant_id = v_row.applicant_profile_id
          ),
          '[]'::jsonb
        ),
        'resume', (
          SELECT jsonb_build_object(
            'storage_path', COALESCE(NULLIF(trim(res.storage_path), ''), res.file_path),
            'original_filename', COALESCE(NULLIF(trim(res.original_filename), ''), res.file_name, 'Resume.pdf'),
            'file_size_bytes', res.file_size_bytes,
            'uploaded_at', res.uploaded_at
          )
          FROM public.applicant_resumes res
          WHERE res.applicant_id = v_row.applicant_profile_id
          ORDER BY res.uploaded_at DESC
          LIMIT 1
        )
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', v_campaign.id,
      'job_title', v_campaign.job_title,
      'department', v_campaign.department,
      'status', v_campaign.status
    ),
    'snapshot', jsonb_build_object(
      'id', v_locked_snapshot.id,
      'finalized_at', v_locked_snapshot.finalized_at,
      'ranking_config_version', v_locked_snapshot.ranking_config_version
    ),
    'candidates', v_items
  );
END;
$$;

-- 2. Audited single-action logger for view_profile, download_resume, copy_contact
CREATE OR REPLACE FUNCTION public.record_identity_access_action(
  p_campaign_id UUID,
  p_application_id UUID,
  p_action TEXT,
  p_purpose TEXT DEFAULT 'post_shortlist_interview_coordination'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_log_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.can_company_reveal_candidate(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: identity access denied for this candidate.';
  END IF;

  IF p_action NOT IN ('view_profile', 'download_resume', 'copy_contact') THEN
    RAISE EXCEPTION 'Invalid identity access action.';
  END IF;

  INSERT INTO public.identity_access_logs (
    company_user_id,
    campaign_id,
    application_id,
    action,
    purpose
  )
  VALUES (
    v_user_id,
    p_campaign_id,
    p_application_id,
    p_action,
    COALESCE(NULLIF(trim(p_purpose), ''), 'post_shortlist_interview_coordination')
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

-- 3. Update interview status & notes strictly for locked shortlisted candidate + notify applicant
CREATE OR REPLACE FUNCTION public.company_update_interview_record(
  p_campaign_id UUID,
  p_application_id UUID,
  p_interview_status TEXT,
  p_interviewer_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_record public.interview_records%ROWTYPE;
  v_applicant_user_id UUID;
  v_job_title TEXT;
  v_company_name TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.can_company_reveal_candidate(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: candidate is not in this company''s locked shortlist.';
  END IF;

  INSERT INTO public.interview_records (
    campaign_id,
    application_id,
    interview_status,
    interviewer_notes
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    p_interview_status,
    COALESCE(p_interviewer_notes, '')
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    interview_status = EXCLUDED.interview_status,
    interviewer_notes = EXCLUDED.interviewer_notes
  RETURNING * INTO v_record;

  INSERT INTO public.identity_access_logs (
    company_user_id,
    campaign_id,
    application_id,
    action,
    purpose
  )
  VALUES (
    v_user_id,
    p_campaign_id,
    p_application_id,
    'update_interview_status',
    format('Updated interview status to %s', p_interview_status)
  );

  SELECT ap.user_id, hc.job_title, hc.company_name_snapshot
  INTO v_applicant_user_id, v_job_title, v_company_name
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  IF v_applicant_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_applicant_user_id,
      p_application_id,
      p_campaign_id,
      'status_changed',
      'Interview Status Update',
      format('%s updated your interview status for %s to: %s.', v_company_name, v_job_title, replace(p_interview_status, '_', ' '))
    );
  END IF;

  RETURN to_jsonb(v_record);
END;
$$;

-- 4. Applicant-facing shortlisted updates & interview availability (zero peer data)
CREATE OR REPLACE FUNCTION public.get_applicant_shortlisted_updates()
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
        'shortlisted_at', sr.approved_at,
        'interview_status', COALESCE(ir.interview_status, 'pending_outreach'),
        'scheduled_at', ir.scheduled_at,
        'applicant_ready_for_interview', COALESCE(ir.applicant_ready_for_interview, TRUE),
        'applicant_availability_note', COALESCE(ir.applicant_availability_note, '')
      )
      ORDER BY sr.approved_at DESC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  JOIN public.shortlist_records sr
    ON sr.application_id = a.id
   AND sr.shortlist_status = 'locked'
  LEFT JOIN public.interview_records ir ON ir.application_id = a.id
  WHERE ap.user_id = v_user_id
    AND a.application_status = 'Shortlisted';

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.applicant_update_interview_availability(
  p_application_id UUID,
  p_ready BOOLEAN,
  p_availability_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_id UUID;
  v_record public.interview_records%ROWTYPE;
BEGIN
  IF NOT public.owns_application(p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: application does not belong to you.';
  END IF;

  SELECT a.campaign_id INTO v_campaign_id
  FROM public.applications a
  JOIN public.shortlist_records sr
    ON sr.application_id = a.id AND sr.shortlist_status = 'locked'
  WHERE a.id = p_application_id AND a.application_status = 'Shortlisted';

  IF v_campaign_id IS NULL THEN
    RAISE EXCEPTION 'Application is not in a locked shortlist state.';
  END IF;

  INSERT INTO public.interview_records (
    campaign_id,
    application_id,
    applicant_ready_for_interview,
    applicant_availability_note
  )
  VALUES (
    v_campaign_id,
    p_application_id,
    COALESCE(p_ready, TRUE),
    COALESCE(p_availability_note, '')
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    applicant_ready_for_interview = COALESCE(p_ready, TRUE),
    applicant_availability_note = COALESCE(p_availability_note, '')
  RETURNING * INTO v_record;

  RETURN jsonb_build_object(
    'application_id', v_record.application_id,
    'interview_status', v_record.interview_status,
    'applicant_ready_for_interview', v_record.applicant_ready_for_interview,
    'applicant_availability_note', v_record.applicant_availability_note
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_shortlisted_campaign_candidates(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_identity_access_action(UUID, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_update_interview_record(UUID, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_applicant_shortlisted_updates() TO authenticated;
GRANT EXECUTE ON FUNCTION public.applicant_update_interview_availability(UUID, BOOLEAN, TEXT) TO authenticated;
