-- ============================================================================
-- MeritIQ — Step 19: Final Recruitment Decisions, Offers & Campaign Closure
-- File: supabase/migrations/010_meritiq_step19_decisions_closure.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Expands applications.application_status & application_status_history CHECK
--     constraints cleanly to include 'Waitlisted'.
--   * Expands notifications.type CHECK constraint for final decisions/offers/closure.
--   * Creates: hiring_decisions, offer_records, campaign_closure_logs,
--     hiring_decision_audit_logs.
--   * Enforces shortlisted-only decisions, human attribution, post-closure locks,
--     controlled audited corrections, and zero reviewer_notes exposure to applicants.
-- ============================================================================

-- A. Safely include 'Waitlisted' in recruitment stages & new notification types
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
        'Waitlisted',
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
        'Waitlisted',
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
        'interview_feedback_updated',
        'final_decision_published',
        'offer_updated',
        'campaign_closed'
      )
    );
END
$$;

-- ============================================================================
-- B. public.hiring_decisions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.hiring_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  decision_status TEXT NOT NULL
    CHECK (decision_status IN ('Selected', 'Waitlisted', 'Not Selected')),
  decision_reason TEXT NOT NULL DEFAULT '',
  applicant_feedback TEXT NOT NULL DEFAULT '',
  reviewer_notes TEXT NOT NULL DEFAULT '',
  decided_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hiring_decisions_campaign_id
  ON public.hiring_decisions (campaign_id, decision_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hiring_decisions_updated_at'
      AND tgrelid = 'public.hiring_decisions'::regclass
  ) THEN
    CREATE TRIGGER trg_hiring_decisions_updated_at
      BEFORE UPDATE ON public.hiring_decisions
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- C. public.offer_records
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.offer_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  offer_status TEXT NOT NULL DEFAULT 'Offer Drafted'
    CHECK (
      offer_status IN (
        'Offer Drafted',
        'Offer Sent',
        'Accepted',
        'Declined',
        'Expired'
      )
    ),
  offer_summary TEXT NOT NULL DEFAULT '',
  next_steps_instructions TEXT NOT NULL DEFAULT '',
  response_note TEXT NOT NULL DEFAULT '',
  expires_at DATE NULL,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  sent_at TIMESTAMPTZ NULL,
  responded_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offer_records_campaign_id
  ON public.offer_records (campaign_id, offer_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_offer_records_updated_at'
      AND tgrelid = 'public.offer_records'::regclass
  ) THEN
    CREATE TRIGGER trg_offer_records_updated_at
      BEFORE UPDATE ON public.offer_records
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- D. public.campaign_closure_logs & public.hiring_decision_audit_logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campaign_closure_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  closed_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  closure_note TEXT NOT NULL DEFAULT '',
  summary_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'closed' CHECK (status IN ('closed', 'reopened_admin')),
  correction_reason TEXT NOT NULL DEFAULT '',
  closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_closure_logs_campaign_id
  ON public.campaign_closure_logs (campaign_id, closed_at DESC);

CREATE TABLE IF NOT EXISTS public.hiring_decision_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  action TEXT NOT NULL
    CHECK (
      action IN (
        'decision_recorded',
        'offer_updated',
        'campaign_closed',
        'controlled_correction'
      )
    ),
  performed_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL DEFAULT '',
  previous_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hiring_decision_audit_logs_campaign_id
  ON public.hiring_decision_audit_logs (campaign_id, created_at DESC);

-- ============================================================================
-- E. Post-Closure Mutation Guards
-- ============================================================================
CREATE OR REPLACE FUNCTION public.guard_closed_campaign_decisions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allow TEXT := current_setting('meritiq.allow_closure_correction', TRUE);
  v_status TEXT;
BEGIN
  IF auth.role() = 'authenticated' AND COALESCE(v_allow, '') <> 'true' THEN
    SELECT status INTO v_status
    FROM public.hiring_campaigns
    WHERE id = COALESCE(NEW.campaign_id, OLD.campaign_id);

    IF v_status = 'closed' THEN
      RAISE EXCEPTION 'Campaign is closed. Final decisions cannot be changed without a controlled audited correction.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_closed_hiring_decisions'
      AND tgrelid = 'public.hiring_decisions'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_closed_hiring_decisions
      BEFORE INSERT OR UPDATE OR DELETE ON public.hiring_decisions
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_closed_campaign_decisions();
  END IF;
END
$$;

-- ============================================================================
-- F. Row Level Security (Strict Isolation)
-- ============================================================================
ALTER TABLE public.hiring_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_closure_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hiring_decision_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- hiring_decisions: strictly owning company ONLY (applicants use filtered RPC so reviewer_notes is never exposed)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hiring_decisions'
      AND policyname = 'Companies manage own hiring decisions'
  ) THEN
    CREATE POLICY "Companies manage own hiring decisions"
      ON public.hiring_decisions FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  -- offer_records: owning company full management; applicant can read ONLY sent/responded offers
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'offer_records'
      AND policyname = 'Companies manage own campaign offers'
  ) THEN
    CREATE POLICY "Companies manage own campaign offers"
      ON public.offer_records FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'offer_records'
      AND policyname = 'Applicants read own sent offers'
  ) THEN
    CREATE POLICY "Applicants read own sent offers"
      ON public.offer_records FOR SELECT TO authenticated
      USING (
        public.owns_application(application_id)
        AND offer_status IN ('Offer Sent', 'Accepted', 'Declined', 'Expired')
      );
  END IF;

  -- closure & decision audit logs: owning company SELECT-only
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_closure_logs'
      AND policyname = 'Companies read own campaign closure logs'
  ) THEN
    CREATE POLICY "Companies read own campaign closure logs"
      ON public.campaign_closure_logs FOR SELECT TO authenticated
      USING (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hiring_decision_audit_logs'
      AND policyname = 'Companies read own decision audit logs'
  ) THEN
    CREATE POLICY "Companies read own decision audit logs"
      ON public.hiring_decision_audit_logs FOR SELECT TO authenticated
      USING (public.owns_campaign(campaign_id));
  END IF;
END
$$;

GRANT SELECT ON public.hiring_decisions TO authenticated;
GRANT SELECT ON public.offer_records TO authenticated;
GRANT SELECT ON public.campaign_closure_logs TO authenticated;
GRANT SELECT ON public.hiring_decision_audit_logs TO authenticated;

-- ============================================================================
-- G. Trusted Decision, Offer & Campaign Closure RPCs
-- ============================================================================

-- Helper check: applicant must belong to this campaign's locked shortlist
CREATE OR REPLACE FUNCTION public.is_shortlisted_for_decision(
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
    JOIN public.shortlist_records sr
      ON sr.campaign_id = hc.id
     AND sr.application_id = p_application_id
     AND sr.shortlist_status = 'locked'
    JOIN public.applications a
      ON a.id = p_application_id
     AND a.campaign_id = hc.id
    WHERE hc.id = p_campaign_id
      AND public.owns_campaign(hc.id)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_shortlisted_for_decision(UUID, UUID) TO authenticated;

-- 1. Company Final Decision Workspace (Anonymous applicant IDs + scores + interview feedback)
CREATE OR REPLACE FUNCTION public.get_company_decision_workspace(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign RECORD;
  v_locked BOOLEAN := FALSE;
  v_candidates JSONB := '[]'::jsonb;
  v_closures JSONB := '[]'::jsonb;
  v_audits JSONB := '[]'::jsonb;
  v_total_apps INTEGER := 0;
BEGIN
  IF NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized: company ownership required.';
  END IF;

  SELECT id, job_title, department, status, vacancies, closed_at
  INTO v_campaign
  FROM public.hiring_campaigns
  WHERE id = p_campaign_id;

  SELECT EXISTS (
    SELECT 1 FROM public.shortlist_snapshots
    WHERE campaign_id = p_campaign_id AND status = 'locked'
  ) INTO v_locked;

  SELECT COUNT(*) INTO v_total_apps
  FROM public.applications
  WHERE campaign_id = p_campaign_id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'application_id', a.id,
        'anonymous_applicant_id', a.anonymous_applicant_id,
        'application_status', a.application_status,
        'ranking_position', cr.ranking_position,
        'overall_score', cr.overall_score,
        'score_breakdown', COALESCE(cr.score_breakdown, '{}'::jsonb),
        'ranking_explanation', COALESCE(cr.explanation, ''),
        'assignment_evaluation', CASE
          WHEN ae.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'overall_score', ae.overall_score,
            'technical_score', ae.technical_score,
            'problem_solving_score', ae.problem_solving_score,
            'completeness_score', ae.completeness_score,
            'evaluation_status', ae.evaluation_status,
            'strengths', COALESCE(ae.evaluation_report->'strengths', '[]'::jsonb),
            'areas_needing_clarification', COALESCE(ae.evaluation_report->'areas_needing_clarification', '[]'::jsonb)
          )
        END,
        'interview', CASE
          WHEN ir.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', ir.id,
            'interview_status', ir.interview_status,
            'interview_date', ir.interview_date,
            'interview_type', ir.interview_type,
            'interviewer_name', ir.interviewer_name
          )
        END,
        'interview_feedback', (
          SELECT jsonb_build_object(
            'technical_knowledge', fb.technical_knowledge,
            'problem_solving', fb.problem_solving,
            'role_specific_skills', fb.role_specific_skills,
            'job_relevant_communication', fb.job_relevant_communication,
            'overall_assessment', fb.overall_assessment,
            'written_feedback', fb.written_feedback,
            'recommendation', fb.recommendation
          )
          FROM public.interview_feedback fb
          WHERE fb.interview_id = ir.id
          ORDER BY fb.updated_at DESC
          LIMIT 1
        ),
        'decision', CASE
          WHEN hd.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', hd.id,
            'decision_status', hd.decision_status,
            'decision_reason', hd.decision_reason,
            'applicant_feedback', hd.applicant_feedback,
            'reviewer_notes', hd.reviewer_notes,
            'decided_by', hd.decided_by,
            'decided_at', hd.decided_at
          )
        END,
        'offer', CASE
          WHEN ofr.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', ofr.id,
            'offer_status', ofr.offer_status,
            'offer_summary', ofr.offer_summary,
            'next_steps_instructions', ofr.next_steps_instructions,
            'response_note', ofr.response_note,
            'expires_at', ofr.expires_at,
            'sent_at', ofr.sent_at,
            'responded_at', ofr.responded_at
          )
        END
      )
      ORDER BY cr.ranking_position ASC NULLS LAST, a.applied_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_candidates
  FROM public.applications a
  JOIN public.shortlist_records sr
    ON sr.application_id = a.id
   AND sr.campaign_id = p_campaign_id
   AND sr.shortlist_status = 'locked'
  LEFT JOIN public.candidate_rankings cr ON cr.application_id = a.id
  LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
  LEFT JOIN public.assignment_evaluations ae ON ae.submission_id = s.id
  LEFT JOIN public.interview_records ir ON ir.application_id = a.id
  LEFT JOIN public.hiring_decisions hd ON hd.application_id = a.id
  LEFT JOIN public.offer_records ofr ON ofr.application_id = a.id
  WHERE a.campaign_id = p_campaign_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(cl) ORDER BY cl.closed_at DESC), '[]'::jsonb)
  INTO v_closures
  FROM public.campaign_closure_logs cl
  WHERE cl.campaign_id = p_campaign_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(al) ORDER BY al.created_at DESC), '[]'::jsonb)
  INTO v_audits
  FROM public.hiring_decision_audit_logs al
  WHERE al.campaign_id = p_campaign_id;

  RETURN jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', v_campaign.id,
      'job_title', v_campaign.job_title,
      'department', v_campaign.department,
      'status', v_campaign.status,
      'vacancies', v_campaign.vacancies,
      'closed_at', v_campaign.closed_at,
      'shortlist_locked', v_locked,
      'total_applications', v_total_apps
    ),
    'shortlisted_candidates', v_candidates,
    'closure_logs', v_closures,
    'audit_logs', v_audits
  );
END;
$$;

-- 2. Record human final decision (Selected | Waitlisted | Not Selected)
CREATE OR REPLACE FUNCTION public.record_company_final_decision(
  p_campaign_id UUID,
  p_application_id UUID,
  p_decision_status TEXT,
  p_decision_reason TEXT,
  p_applicant_feedback TEXT DEFAULT '',
  p_reviewer_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_camp_status TEXT;
  v_prev_app_status TEXT;
  v_prev_decision RECORD;
  v_applicant_user_id UUID;
  v_job_title TEXT;
  v_company_name TEXT;
  v_decision public.hiring_decisions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_shortlisted_for_decision(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Only shortlisted applicants in your own locked campaign can receive final decisions.';
  END IF;

  IF p_decision_status NOT IN ('Selected', 'Waitlisted', 'Not Selected') THEN
    RAISE EXCEPTION 'Invalid final decision status.';
  END IF;

  IF char_length(trim(COALESCE(p_decision_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Provide a clear job-related decision reason (at least 5 characters).';
  END IF;

  SELECT status, job_title, company_name_snapshot
  INTO v_camp_status, v_job_title, v_company_name
  FROM public.hiring_campaigns
  WHERE id = p_campaign_id;

  IF v_camp_status = 'closed' THEN
    RAISE EXCEPTION 'Campaign is closed. Use the controlled correction action with an audit reason to modify decisions.';
  END IF;

  SELECT decision_status INTO v_prev_decision
  FROM public.hiring_decisions
  WHERE application_id = p_application_id;

  SELECT a.application_status, ap.user_id
  INTO v_prev_app_status, v_applicant_user_id
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  WHERE a.id = p_application_id;

  INSERT INTO public.hiring_decisions (
    campaign_id,
    application_id,
    decision_status,
    decision_reason,
    applicant_feedback,
    reviewer_notes,
    decided_by,
    decided_at
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    p_decision_status,
    trim(p_decision_reason),
    COALESCE(p_applicant_feedback, ''),
    COALESCE(p_reviewer_notes, ''),
    v_user_id,
    NOW()
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    decision_status = EXCLUDED.decision_status,
    decision_reason = EXCLUDED.decision_reason,
    applicant_feedback = EXCLUDED.applicant_feedback,
    reviewer_notes = EXCLUDED.reviewer_notes,
    decided_by = v_user_id,
    decided_at = NOW()
  RETURNING * INTO v_decision;

  IF v_prev_app_status IS DISTINCT FROM p_decision_status THEN
    UPDATE public.applications
    SET application_status = p_decision_status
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
      v_prev_app_status,
      p_decision_status,
      v_user_id,
      trim(p_decision_reason)
    );
  END IF;

  INSERT INTO public.hiring_decision_audit_logs (
    campaign_id,
    application_id,
    action,
    performed_by,
    reason,
    previous_state,
    new_state
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    'decision_recorded',
    v_user_id,
    trim(p_decision_reason),
    jsonb_build_object('decision_status', v_prev_decision.decision_status),
    jsonb_build_object('decision_status', p_decision_status)
  );

  IF v_applicant_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_applicant_user_id,
      p_application_id,
      p_campaign_id,
      'final_decision_published',
      'Final Recruitment Decision Available',
      format('%s has updated your final recruitment decision for %s to: %s.', v_company_name, v_job_title, p_decision_status)
    );
  END IF;

  RETURN to_jsonb(v_decision);
END;
$$;

-- 3. Controlled correction after campaign closure (requires detailed audit reason)
CREATE OR REPLACE FUNCTION public.correct_closed_campaign_decision(
  p_campaign_id UUID,
  p_application_id UUID,
  p_decision_status TEXT,
  p_decision_reason TEXT,
  p_applicant_feedback TEXT,
  p_reviewer_notes TEXT,
  p_correction_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_prev_status TEXT;
  v_decision public.hiring_decisions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_shortlisted_for_decision(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized controlled decision correction.';
  END IF;

  IF char_length(trim(COALESCE(p_correction_reason, ''))) < 10 THEN
    RAISE EXCEPTION 'Controlled post-closure correction requires an audit reason (at least 10 characters).';
  END IF;

  PERFORM set_config('meritiq.allow_closure_correction', 'true', TRUE);

  SELECT decision_status INTO v_prev_status
  FROM public.hiring_decisions
  WHERE application_id = p_application_id;

  INSERT INTO public.hiring_decisions (
    campaign_id,
    application_id,
    decision_status,
    decision_reason,
    applicant_feedback,
    reviewer_notes,
    decided_by,
    decided_at
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    p_decision_status,
    trim(p_decision_reason),
    COALESCE(p_applicant_feedback, ''),
    COALESCE(p_reviewer_notes, ''),
    v_user_id,
    NOW()
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    decision_status = EXCLUDED.decision_status,
    decision_reason = EXCLUDED.decision_reason,
    applicant_feedback = EXCLUDED.applicant_feedback,
    reviewer_notes = EXCLUDED.reviewer_notes,
    decided_by = v_user_id,
    decided_at = NOW()
  RETURNING * INTO v_decision;

  UPDATE public.applications
  SET application_status = p_decision_status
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
    v_prev_status,
    p_decision_status,
    v_user_id,
    format('Controlled correction: %s', trim(p_correction_reason))
  );

  INSERT INTO public.hiring_decision_audit_logs (
    campaign_id,
    application_id,
    action,
    performed_by,
    reason,
    previous_state,
    new_state
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    'controlled_correction',
    v_user_id,
    trim(p_correction_reason),
    jsonb_build_object('decision_status', v_prev_status),
    jsonb_build_object('decision_status', p_decision_status)
  );

  RETURN to_jsonb(v_decision);
END;
$$;

-- 4. Company basic offer-management workflow (non-binding offer tracking)
CREATE OR REPLACE FUNCTION public.upsert_company_offer(
  p_campaign_id UUID,
  p_application_id UUID,
  p_offer_status TEXT,
  p_offer_summary TEXT,
  p_next_steps_instructions TEXT DEFAULT '',
  p_expires_at DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_camp_status TEXT;
  v_decision_status TEXT;
  v_applicant_user_id UUID;
  v_job_title TEXT;
  v_company_name TEXT;
  v_offer public.offer_records%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_shortlisted_for_decision(p_campaign_id, p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized offer action.';
  END IF;

  IF p_offer_status NOT IN ('Offer Drafted', 'Offer Sent', 'Expired') THEN
    RAISE EXCEPTION 'Company may set offer status to Offer Drafted, Offer Sent, or Expired.';
  END IF;

  SELECT status, job_title, company_name_snapshot
  INTO v_camp_status, v_job_title, v_company_name
  FROM public.hiring_campaigns
  WHERE id = p_campaign_id;

  IF v_camp_status = 'closed' THEN
    RAISE EXCEPTION 'Campaign is closed and offer records cannot be modified.';
  END IF;

  SELECT decision_status INTO v_decision_status
  FROM public.hiring_decisions
  WHERE application_id = p_application_id;

  IF v_decision_status IS DISTINCT FROM 'Selected' THEN
    RAISE EXCEPTION 'Offers can only be created for candidates marked as Selected.';
  END IF;

  INSERT INTO public.offer_records (
    campaign_id,
    application_id,
    offer_status,
    offer_summary,
    next_steps_instructions,
    expires_at,
    created_by,
    sent_at
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    p_offer_status,
    COALESCE(p_offer_summary, ''),
    COALESCE(p_next_steps_instructions, ''),
    p_expires_at,
    v_user_id,
    CASE WHEN p_offer_status = 'Offer Sent' THEN NOW() ELSE NULL END
  )
  ON CONFLICT (application_id) DO UPDATE
  SET
    offer_status = EXCLUDED.offer_status,
    offer_summary = EXCLUDED.offer_summary,
    next_steps_instructions = EXCLUDED.next_steps_instructions,
    expires_at = EXCLUDED.expires_at,
    sent_at = COALESCE(public.offer_records.sent_at, CASE WHEN EXCLUDED.offer_status = 'Offer Sent' THEN NOW() ELSE NULL END)
  RETURNING * INTO v_offer;

  INSERT INTO public.hiring_decision_audit_logs (
    campaign_id,
    application_id,
    action,
    performed_by,
    reason,
    new_state
  )
  VALUES (
    p_campaign_id,
    p_application_id,
    'offer_updated',
    v_user_id,
    format('Offer status set to %s', p_offer_status),
    jsonb_build_object('offer_status', p_offer_status)
  );

  IF p_offer_status IN ('Offer Sent', 'Expired') THEN
    SELECT ap.user_id INTO v_applicant_user_id
    FROM public.applications a
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    WHERE a.id = p_application_id;

    IF v_applicant_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
      VALUES (
        v_applicant_user_id,
        p_application_id,
        p_campaign_id,
        'offer_updated',
        CASE WHEN p_offer_status = 'Offer Sent' THEN 'Offer Details Available' ELSE 'Offer Status Updated' END,
        format('%s updated your offer status for %s: %s.', v_company_name, v_job_title, p_offer_status)
      );
    END IF;
  END IF;

  RETURN to_jsonb(v_offer);
END;
$$;

-- 5. Close campaign permanently with summary snapshot & audit record
CREATE OR REPLACE FUNCTION public.close_recruitment_campaign(
  p_campaign_id UUID,
  p_closure_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_camp_status TEXT;
  v_job_title TEXT;
  v_summary JSONB;
  v_closure public.campaign_closure_logs%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized campaign closure.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));

  SELECT status, job_title INTO v_camp_status, v_job_title
  FROM public.hiring_campaigns
  WHERE id = p_campaign_id;

  IF v_camp_status = 'closed' THEN
    RAISE EXCEPTION 'Campaign is already closed.';
  END IF;

  SELECT jsonb_build_object(
    'total_applications', (SELECT COUNT(*) FROM public.applications WHERE campaign_id = p_campaign_id),
    'shortlisted_count', (SELECT COUNT(*) FROM public.shortlist_records WHERE campaign_id = p_campaign_id AND shortlist_status = 'locked'),
    'selected_count', (SELECT COUNT(*) FROM public.hiring_decisions WHERE campaign_id = p_campaign_id AND decision_status = 'Selected'),
    'waitlisted_count', (SELECT COUNT(*) FROM public.hiring_decisions WHERE campaign_id = p_campaign_id AND decision_status = 'Waitlisted'),
    'not_selected_count', (SELECT COUNT(*) FROM public.hiring_decisions WHERE campaign_id = p_campaign_id AND decision_status = 'Not Selected'),
    'offers_sent_count', (SELECT COUNT(*) FROM public.offer_records WHERE campaign_id = p_campaign_id AND offer_status IN ('Offer Sent', 'Accepted', 'Declined', 'Expired')),
    'offers_accepted_count', (SELECT COUNT(*) FROM public.offer_records WHERE campaign_id = p_campaign_id AND offer_status = 'Accepted')
  ) INTO v_summary;

  UPDATE public.hiring_campaigns
  SET
    status = 'closed',
    closed_at = COALESCE(closed_at, NOW())
  WHERE id = p_campaign_id;

  INSERT INTO public.campaign_closure_logs (
    campaign_id,
    closed_by,
    closure_note,
    summary_snapshot,
    status
  )
  VALUES (
    p_campaign_id,
    v_user_id,
    COALESCE(trim(p_closure_note), ''),
    v_summary,
    'closed'
  )
  RETURNING * INTO v_closure;

  INSERT INTO public.hiring_decision_audit_logs (
    campaign_id,
    application_id,
    action,
    performed_by,
    reason,
    previous_state,
    new_state
  )
  VALUES (
    p_campaign_id,
    NULL,
    'campaign_closed',
    v_user_id,
    COALESCE(NULLIF(trim(p_closure_note), ''), format('Closed hiring campaign %s', v_job_title)),
    jsonb_build_object('status', v_camp_status),
    jsonb_build_object('status', 'closed', 'summary', v_summary)
  );

  RETURN to_jsonb(v_closure);
END;
$$;

-- 6. Applicant-facing Result Page RPC (NEVER exposes internal reviewer_notes or Offer Drafted or peer data)
CREATE OR REPLACE FUNCTION public.get_applicant_application_result(p_application_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_row JSONB;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_application(p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: application does not belong to you.';
  END IF;

  SELECT jsonb_build_object(
    'application_id', a.id,
    'campaign_id', hc.id,
    'anonymous_applicant_id', a.anonymous_applicant_id,
    'job_title', hc.job_title,
    'department', hc.department,
    'company_name', hc.company_name_snapshot,
    'campaign_status', hc.status,
    'application_status', a.application_status,
    'applied_at', a.applied_at,
    'decision', CASE
      WHEN hd.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'decision_status', hd.decision_status,
        'decision_reason', hd.decision_reason,
        'applicant_feedback', hd.applicant_feedback,
        'decided_at', hd.decided_at
      )
    END,
    'offer', CASE
      WHEN ofr.id IS NULL OR ofr.offer_status = 'Offer Drafted' THEN NULL
      ELSE jsonb_build_object(
        'id', ofr.id,
        'offer_status', ofr.offer_status,
        'offer_summary', ofr.offer_summary,
        'next_steps_instructions', ofr.next_steps_instructions,
        'response_note', ofr.response_note,
        'expires_at', ofr.expires_at,
        'sent_at', ofr.sent_at,
        'responded_at', ofr.responded_at
      )
    END,
    'interview', CASE
      WHEN ir.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'interview_status', ir.interview_status,
        'interview_date', ir.interview_date,
        'start_time', ir.start_time,
        'timezone', ir.timezone,
        'interview_type', ir.interview_type
      )
    END,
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
  INTO v_row
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  LEFT JOIN public.hiring_decisions hd ON hd.application_id = a.id
  LEFT JOIN public.offer_records ofr ON ofr.application_id = a.id
  LEFT JOIN public.interview_records ir ON ir.application_id = a.id
  WHERE a.id = p_application_id;

  RETURN v_row;
END;
$$;

-- 7. Applicant responds to a sent non-expired offer (Accepted | Declined)
CREATE OR REPLACE FUNCTION public.applicant_respond_to_offer(
  p_application_id UUID,
  p_offer_response TEXT,
  p_response_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_offer public.offer_records%ROWTYPE;
  v_company_user_id UUID;
  v_job_title TEXT;
  v_anon_id TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_application(p_application_id) THEN
    RAISE EXCEPTION 'Unauthorized: application does not belong to you.';
  END IF;

  IF p_offer_response NOT IN ('Accepted', 'Declined') THEN
    RAISE EXCEPTION 'Response must be Accepted or Declined.';
  END IF;

  SELECT * INTO v_offer FROM public.offer_records WHERE application_id = p_application_id;
  IF v_offer.id IS NULL OR v_offer.offer_status <> 'Offer Sent' THEN
    RAISE EXCEPTION 'No active offer awaiting response.';
  END IF;

  IF v_offer.expires_at IS NOT NULL AND v_offer.expires_at < CURRENT_DATE THEN
    UPDATE public.offer_records SET offer_status = 'Expired' WHERE id = v_offer.id;
    RAISE EXCEPTION 'This offer has expired.';
  END IF;

  UPDATE public.offer_records
  SET
    offer_status = p_offer_response,
    response_note = COALESCE(p_response_note, ''),
    responded_at = NOW()
  WHERE id = v_offer.id
  RETURNING * INTO v_offer;

  SELECT c.user_id, hc.job_title, a.anonymous_applicant_id
  INTO v_company_user_id, v_job_title, v_anon_id
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  JOIN public.companies c ON c.id = hc.company_id
  WHERE a.id = p_application_id;

  IF v_company_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (
      v_company_user_id,
      p_application_id,
      v_offer.campaign_id,
      'offer_updated',
      format('Offer %s', p_offer_response),
      format('Selected candidate (%s) %s the offer for %s.', v_anon_id, lower(p_offer_response), v_job_title)
    );
  END IF;

  RETURN to_jsonb(v_offer);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_company_decision_workspace(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_company_final_decision(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.correct_closed_campaign_decision(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_company_offer(UUID, UUID, TEXT, TEXT, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_recruitment_campaign(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_applicant_application_result(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.applicant_respond_to_offer(UUID, TEXT, TEXT) TO authenticated;
