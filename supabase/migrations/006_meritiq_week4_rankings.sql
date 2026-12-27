-- ============================================================================
-- MeritIQ — Week 4, Step 2: Candidate Ranking Engine & Blind Shortlisting
-- File: supabase/migrations/006_meritiq_week4_rankings.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Does NOT drop existing tables, data, triggers, or policies.
--   * Creates: campaign_ranking_configs, candidate_rankings,
--     shortlist_records, ranking_audit_logs.
--   * Enforces strict 100% weight sum constraint, config versioning,
--     advisory-locked shortlist approval, and zero PII / zero college / zero
--     demographic ranking inputs.
-- ============================================================================

-- ============================================================================
-- A. public.campaign_ranking_configs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campaign_ranking_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  assignment_weight NUMERIC(5, 2) NOT NULL DEFAULT 35.00
    CHECK (assignment_weight >= 0 AND assignment_weight <= 100),
  technical_skill_weight NUMERIC(5, 2) NOT NULL DEFAULT 25.00
    CHECK (technical_skill_weight >= 0 AND technical_skill_weight <= 100),
  problem_solving_weight NUMERIC(5, 2) NOT NULL DEFAULT 15.00
    CHECK (problem_solving_weight >= 0 AND problem_solving_weight <= 100),
  question_performance_weight NUMERIC(5, 2) NOT NULL DEFAULT 15.00
    CHECK (question_performance_weight >= 0 AND question_performance_weight <= 100),
  skill_match_weight NUMERIC(5, 2) NOT NULL DEFAULT 10.00
    CHECK (skill_match_weight >= 0 AND skill_match_weight <= 100),
  minimum_qualifying_score NUMERIC(5, 2) NOT NULL DEFAULT 70.00
    CHECK (minimum_qualifying_score >= 0 AND minimum_qualifying_score <= 100),
  maximum_shortlist_size INTEGER NOT NULL DEFAULT 10
    CHECK (maximum_shortlist_size >= 1 AND maximum_shortlist_size <= 500),
  require_evaluation_completion BOOLEAN NOT NULL DEFAULT TRUE,
  tie_breaker_order TEXT[] NOT NULL DEFAULT ARRAY[
    'assignment_score',
    'question_performance_score',
    'technical_skill_score',
    'problem_solving_score',
    'skill_match_score'
  ],
  config_version INTEGER NOT NULL DEFAULT 1 CHECK (config_version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ranking_weights_sum_100 CHECK (
    round(
      assignment_weight +
      technical_skill_weight +
      problem_solving_weight +
      question_performance_weight +
      skill_match_weight
    ) = 100
  )
);

CREATE INDEX IF NOT EXISTS idx_campaign_ranking_configs_campaign_id
  ON public.campaign_ranking_configs (campaign_id);

CREATE OR REPLACE FUNCTION public.bump_ranking_config_version()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.assignment_weight IS DISTINCT FROM OLD.assignment_weight
      OR NEW.technical_skill_weight IS DISTINCT FROM OLD.technical_skill_weight
      OR NEW.problem_solving_weight IS DISTINCT FROM OLD.problem_solving_weight
      OR NEW.question_performance_weight IS DISTINCT FROM OLD.question_performance_weight
      OR NEW.skill_match_weight IS DISTINCT FROM OLD.skill_match_weight
      OR NEW.minimum_qualifying_score IS DISTINCT FROM OLD.minimum_qualifying_score
      OR NEW.maximum_shortlist_size IS DISTINCT FROM OLD.maximum_shortlist_size
      OR NEW.require_evaluation_completion IS DISTINCT FROM OLD.require_evaluation_completion
      OR NEW.tie_breaker_order IS DISTINCT FROM OLD.tie_breaker_order
    THEN
      NEW.config_version := OLD.config_version + 1;
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_campaign_ranking_configs_version'
      AND tgrelid = 'public.campaign_ranking_configs'::regclass
  ) THEN
    CREATE TRIGGER trg_campaign_ranking_configs_version
      BEFORE UPDATE ON public.campaign_ranking_configs
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_ranking_config_version();
  END IF;
END
$$;

-- ============================================================================
-- B. public.candidate_rankings
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.candidate_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  overall_score NUMERIC(5, 2) NULL
    CHECK (overall_score IS NULL OR (overall_score >= 0 AND overall_score <= 100)),
  score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  ranking_position INTEGER NULL CHECK (ranking_position IS NULL OR ranking_position >= 1),
  evaluation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (evaluation_status IN ('pending', 'provisional', 'complete', 'needs_review')),
  explanation TEXT NOT NULL DEFAULT '',
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_rankings_campaign_pos
  ON public.candidate_rankings (campaign_id, ranking_position NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_candidate_rankings_score
  ON public.candidate_rankings (campaign_id, overall_score DESC NULLS LAST);

-- ============================================================================
-- C. public.shortlist_records
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shortlist_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  shortlist_status TEXT NOT NULL DEFAULT 'proposed'
    CHECK (shortlist_status IN ('proposed', 'approved', 'rejected_from_shortlist', 'locked')),
  approved_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ NULL,
  reviewer_confirmation_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shortlist_records_campaign_id
  ON public.shortlist_records (campaign_id, shortlist_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_shortlist_records_updated_at'
      AND tgrelid = 'public.shortlist_records'::regclass
  ) THEN
    CREATE TRIGGER trg_shortlist_records_updated_at
      BEFORE UPDATE ON public.shortlist_records
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- D. public.ranking_audit_logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ranking_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  triggered_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  trigger_reason TEXT NOT NULL DEFAULT 'recalculation',
  config_version INTEGER NOT NULL DEFAULT 1,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ranking_audit_logs_campaign_id
  ON public.ranking_audit_logs (campaign_id, created_at DESC);

-- Mark existing rankings for review/recalculation whenever evaluation inputs change
CREATE OR REPLACE FUNCTION public.mark_ranking_stale_on_eval_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_id UUID;
  v_app_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'assignment_evaluations' THEN
    SELECT a.campaign_id, a.id
    INTO v_campaign_id, v_app_id
    FROM public.assignment_submissions s
    JOIN public.applications a ON a.id = s.application_id
    WHERE s.id = COALESCE(NEW.submission_id, OLD.submission_id);
  ELSIF TG_TABLE_NAME = 'reviewer_evaluations' THEN
    SELECT a.campaign_id, a.id
    INTO v_campaign_id, v_app_id
    FROM public.assignment_evaluations ae
    JOIN public.assignment_submissions s ON s.id = ae.submission_id
    JOIN public.applications a ON a.id = s.application_id
    WHERE ae.id = COALESCE(NEW.evaluation_id, OLD.evaluation_id);
  ELSIF TG_TABLE_NAME = 'candidate_question_responses' THEN
    SELECT a.campaign_id, a.id
    INTO v_campaign_id, v_app_id
    FROM public.personalized_questions pq
    JOIN public.assignment_evaluations ae ON ae.id = pq.evaluation_id
    JOIN public.assignment_submissions s ON s.id = ae.submission_id
    JOIN public.applications a ON a.id = s.application_id
    WHERE pq.id = COALESCE(NEW.question_id, OLD.question_id);
  END IF;

  IF v_app_id IS NOT NULL THEN
    UPDATE public.candidate_rankings
    SET score_breakdown = jsonb_set(COALESCE(score_breakdown, '{}'::jsonb), '{stale}', 'true'::jsonb)
    WHERE application_id = v_app_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_eval_marks_ranking_stale'
      AND tgrelid = 'public.assignment_evaluations'::regclass
  ) THEN
    CREATE TRIGGER trg_eval_marks_ranking_stale
      AFTER INSERT OR UPDATE ON public.assignment_evaluations
      FOR EACH ROW
      EXECUTE FUNCTION public.mark_ranking_stale_on_eval_change();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_reviewer_eval_marks_ranking_stale'
      AND tgrelid = 'public.reviewer_evaluations'::regclass
  ) THEN
    CREATE TRIGGER trg_reviewer_eval_marks_ranking_stale
      AFTER INSERT OR UPDATE ON public.reviewer_evaluations
      FOR EACH ROW
      EXECUTE FUNCTION public.mark_ranking_stale_on_eval_change();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_question_resp_marks_ranking_stale'
      AND tgrelid = 'public.candidate_question_responses'::regclass
  ) THEN
    CREATE TRIGGER trg_question_resp_marks_ranking_stale
      AFTER INSERT OR UPDATE ON public.candidate_question_responses
      FOR EACH ROW
      EXECUTE FUNCTION public.mark_ranking_stale_on_eval_change();
  END IF;
END
$$;

-- ============================================================================
-- E. Row Level Security (Strict Owning-Company Isolation, Zero Applicant Reads)
-- ============================================================================
ALTER TABLE public.campaign_ranking_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shortlist_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ranking_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_ranking_configs'
      AND policyname = 'Companies manage own campaign ranking configs'
  ) THEN
    CREATE POLICY "Companies manage own campaign ranking configs"
      ON public.campaign_ranking_configs FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'candidate_rankings'
      AND policyname = 'Companies manage own candidate rankings'
  ) THEN
    CREATE POLICY "Companies manage own candidate rankings"
      ON public.candidate_rankings FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'shortlist_records'
      AND policyname = 'Companies manage own shortlist records'
  ) THEN
    CREATE POLICY "Companies manage own shortlist records"
      ON public.shortlist_records FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ranking_audit_logs'
      AND policyname = 'Companies read and insert own ranking audit logs'
  ) THEN
    CREATE POLICY "Companies read and insert own ranking audit logs"
      ON public.ranking_audit_logs FOR ALL TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_ranking_configs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidate_rankings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shortlist_records TO authenticated;
GRANT SELECT, INSERT ON public.ranking_audit_logs TO authenticated;

-- ============================================================================
-- F. Blind Ranking Input & Shortlist Finalization RPCs (Zero PII Exposed)
-- ============================================================================

-- 1. Returns strictly anonymous performance inputs + skill names for server scoring.
--    NEVER returns applicant_id, user_id, name, email, phone, college, CGPA, or demographics.
CREATE OR REPLACE FUNCTION public.get_company_ranking_inputs(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized access to campaign ranking inputs.';
  END IF;

  SELECT jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', hc.id,
      'job_title', hc.job_title,
      'department', hc.department,
      'minimum_qualifying_score', hc.min_qualifying_score,
      'maximum_shortlist_size', hc.max_shortlist_size,
      'require_technical_questions', hc.require_technical_questions
    ),
    'config', COALESCE(
      (
        SELECT to_jsonb(cfg)
        FROM public.campaign_ranking_configs cfg
        WHERE cfg.campaign_id = hc.id
      ),
      jsonb_build_object(
        'campaign_id', hc.id,
        'assignment_weight', 35,
        'technical_skill_weight', 25,
        'problem_solving_weight', 15,
        'question_performance_weight', 15,
        'skill_match_weight', 10,
        'minimum_qualifying_score', hc.min_qualifying_score,
        'maximum_shortlist_size', hc.max_shortlist_size,
        'require_evaluation_completion', TRUE,
        'tie_breaker_order', ARRAY[
          'assignment_score',
          'question_performance_score',
          'technical_skill_score',
          'problem_solving_score',
          'skill_match_score'
        ],
        'config_version', 1
      )
    ),
    'campaign_skills', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'skill_name', cs.skill_name,
            'skill_category', cs.skill_category
          )
        )
        FROM public.campaign_skills cs
        WHERE cs.campaign_id = hc.id
      ),
      '[]'::jsonb
    ),
    'candidates', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'application_id', a.id,
            'anonymous_applicant_id', a.anonymous_applicant_id,
            'application_status', a.application_status,
            'applied_at', a.applied_at,
            'submission', CASE
              WHEN s.id IS NULL THEN NULL
              ELSE jsonb_build_object(
                'id', s.id,
                'submission_status', s.submission_status,
                'submitted_at', s.submitted_at,
                'integrity_signals', s.integrity_signals
              )
            END,
            'evaluation', CASE
              WHEN ae.id IS NULL THEN NULL
              ELSE jsonb_build_object(
                'id', ae.id,
                'overall_score', ae.overall_score,
                'technical_score', ae.technical_score,
                'problem_solving_score', ae.problem_solving_score,
                'completeness_score', ae.completeness_score,
                'confidence', ae.confidence,
                'evaluation_status', ae.evaluation_status,
                'evaluation_report', ae.evaluation_report
              )
            END,
            'reviewer_evaluation', (
              SELECT jsonb_build_object(
                'reviewer_score', re.reviewer_score,
                'reviewer_notes', re.reviewer_notes,
                'final_review_status', re.final_review_status
              )
              FROM public.reviewer_evaluations re
              WHERE re.evaluation_id = ae.id
              ORDER BY re.updated_at DESC
              LIMIT 1
            ),
            'question_responses', COALESCE(
              (
                SELECT jsonb_agg(
                  jsonb_build_object(
                    'question_id', pq.id,
                    'question_order', pq.question_order,
                    'category', pq.category,
                    'competency', pq.competency,
                    'difficulty', pq.difficulty,
                    'review_status', COALESCE(cqr.review_status, 'pending')
                  )
                )
                FROM public.personalized_questions pq
                LEFT JOIN public.candidate_question_responses cqr
                  ON cqr.question_id = pq.id
                WHERE pq.evaluation_id = ae.id
              ),
              '[]'::jsonb
            ),
            'demonstrated_skill_names', COALESCE(
              (
                SELECT jsonb_agg(DISTINCT ask.skill_name)
                FROM public.applicant_skills ask
                WHERE ask.applicant_id = a.applicant_id
              ),
              '[]'::jsonb
            )
          )
          ORDER BY a.applied_at ASC
        )
        FROM public.applications a
        LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
        LEFT JOIN public.assignment_evaluations ae ON ae.submission_id = s.id
        WHERE a.campaign_id = hc.id
      ),
      '[]'::jsonb
    )
  )
  INTO v_result
  FROM public.hiring_campaigns hc
  WHERE hc.id = p_campaign_id;

  RETURN v_result;
END;
$$;

-- 2. Company-facing ranked list joined cleanly with anonymous_applicant_id & shortlist state (Zero PII)
CREATE OR REPLACE FUNCTION public.get_company_ranked_candidates(p_campaign_id UUID)
RETURNS TABLE (
  ranking_id UUID,
  application_id UUID,
  campaign_id UUID,
  anonymous_applicant_id TEXT,
  application_status TEXT,
  overall_score NUMERIC,
  score_breakdown JSONB,
  ranking_position INTEGER,
  evaluation_status TEXT,
  explanation TEXT,
  calculated_at TIMESTAMPTZ,
  shortlist_status TEXT,
  shortlist_approved_at TIMESTAMPTZ,
  reviewer_confirmation_note TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized access to campaign rankings.';
  END IF;

  RETURN QUERY
  SELECT
    cr.id AS ranking_id,
    cr.application_id,
    cr.campaign_id,
    a.anonymous_applicant_id,
    a.application_status,
    cr.overall_score,
    cr.score_breakdown,
    cr.ranking_position,
    cr.evaluation_status,
    cr.explanation,
    cr.calculated_at,
    sr.shortlist_status,
    sr.approved_at AS shortlist_approved_at,
    COALESCE(sr.reviewer_confirmation_note, '') AS reviewer_confirmation_note
  FROM public.candidate_rankings cr
  JOIN public.applications a ON a.id = cr.application_id
  LEFT JOIN public.shortlist_records sr ON sr.application_id = cr.application_id
  WHERE cr.campaign_id = p_campaign_id
  ORDER BY cr.ranking_position ASC NULLS LAST, cr.overall_score DESC NULLS LAST;
END;
$$;

-- 3. Advisory-locked atomic shortlist finalization (prevents race conditions & enforces limits)
CREATE OR REPLACE FUNCTION public.finalize_company_shortlist(
  p_campaign_id UUID,
  p_application_ids UUID[],
  p_confirmation_note TEXT DEFAULT '',
  p_lock_shortlist BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  shortlisted_count INTEGER,
  shortlist_status TEXT,
  approved_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_max_size INTEGER := 10;
  v_config_ver INTEGER := 1;
  v_target_status TEXT := CASE WHEN p_lock_shortlist THEN 'locked' ELSE 'approved' END;
  v_now TIMESTAMPTZ := NOW();
  v_count INTEGER := COALESCE(array_length(p_application_ids, 1), 0);
  v_app RECORD;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized shortlist approval.';
  END IF;

  -- Serialize concurrent shortlist approvals on this campaign to prevent race conditions
  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));

  SELECT
    COALESCE(cfg.maximum_shortlist_size, hc.max_shortlist_size),
    COALESCE(cfg.config_version, 1)
  INTO v_max_size, v_config_ver
  FROM public.hiring_campaigns hc
  LEFT JOIN public.campaign_ranking_configs cfg ON cfg.campaign_id = hc.id
  WHERE hc.id = p_campaign_id;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Select at least one anonymous candidate to shortlist.';
  END IF;

  IF v_count > v_max_size THEN
    RAISE EXCEPTION 'Selected candidates (%) exceed campaign maximum shortlist size (%).', v_count, v_max_size;
  END IF;

  -- Mark unselected candidates cleanly
  UPDATE public.shortlist_records
  SET
    shortlist_status = 'rejected_from_shortlist',
    approved_by = v_user_id,
    approved_at = v_now,
    reviewer_confirmation_note = COALESCE(p_confirmation_note, '')
  WHERE campaign_id = p_campaign_id
    AND NOT (application_id = ANY(p_application_ids));

  -- Upsert approved/locked shortlist entries and notify applicants (without revealing PII to companies)
  FOR v_app IN
    SELECT a.id AS app_id, a.application_status, ap.user_id AS applicant_user_id, hc.job_title
    FROM public.applications a
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    WHERE a.campaign_id = p_campaign_id
      AND a.id = ANY(p_application_ids)
  LOOP
    INSERT INTO public.shortlist_records (
      campaign_id,
      application_id,
      shortlist_status,
      approved_by,
      approved_at,
      reviewer_confirmation_note
    )
    VALUES (
      p_campaign_id,
      v_app.app_id,
      v_target_status,
      v_user_id,
      v_now,
      COALESCE(p_confirmation_note, '')
    )
    ON CONFLICT (application_id) DO UPDATE
    SET
      shortlist_status = v_target_status,
      approved_by = v_user_id,
      approved_at = v_now,
      reviewer_confirmation_note = COALESCE(p_confirmation_note, '');

    IF v_app.application_status IS DISTINCT FROM 'Shortlisted' THEN
      UPDATE public.applications
      SET application_status = 'Shortlisted'
      WHERE id = v_app.app_id;

      INSERT INTO public.application_status_history (application_id, previous_status, new_status)
      VALUES (v_app.app_id, v_app.application_status, 'Shortlisted');

      INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
      VALUES (
        v_app.applicant_user_id,
        v_app.app_id,
        p_campaign_id,
        'status_changed',
        'Shortlist Update',
        format('Congratulations! Your blind submission for %s has been shortlisted by the hiring team.', v_app.job_title)
      );
    END IF;
  END LOOP;

  INSERT INTO public.ranking_audit_logs (
    campaign_id,
    triggered_by,
    trigger_reason,
    config_version,
    summary
  )
  VALUES (
    p_campaign_id,
    v_user_id,
    CASE WHEN p_lock_shortlist THEN 'shortlist_locked' ELSE 'shortlist_approved' END,
    v_config_ver,
    jsonb_build_object(
      'shortlisted_count', v_count,
      'shortlist_status', v_target_status,
      'confirmation_note', COALESCE(p_confirmation_note, '')
    )
  );

  RETURN QUERY SELECT v_count, v_target_status, v_now;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_company_ranking_inputs(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_ranked_candidates(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_company_shortlist(UUID, UUID[], TEXT, BOOLEAN) TO authenticated;
