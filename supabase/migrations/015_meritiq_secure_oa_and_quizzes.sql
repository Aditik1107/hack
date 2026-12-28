-- ============================================================================
-- MeritIQ — Migration 015: Secure Coding/OA Test, Post-Assignment & Post-OA
--                          Quizzes, Authoring Source Controls & ExamSecure-
--                          Hardened Proctoring Audit System
-- ============================================================================

-- 1. Extend campaign_assignments with authoring source ('company_provided' vs 'meritiq_generated')
ALTER TABLE public.campaign_assignments
  ADD COLUMN IF NOT EXISTS assignment_source TEXT NOT NULL DEFAULT 'company_provided'
  CHECK (assignment_source IN ('company_provided', 'meritiq_generated'));

-- 2. Campaign Coding / OA & Verification Quiz Configuration (Confidential to owning company)
CREATE TABLE IF NOT EXISTS public.campaign_oa_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  oa_source TEXT NOT NULL DEFAULT 'meritiq_generated'
    CHECK (oa_source IN ('company_provided', 'meritiq_generated')),
  oa_title TEXT NOT NULL DEFAULT '',
  oa_instructions TEXT NOT NULL DEFAULT '',
  oa_mode TEXT NOT NULL DEFAULT 'hybrid'
    CHECK (oa_mode IN ('coding', 'mcq', 'hybrid')),
  duration_minutes INTEGER NOT NULL DEFAULT 60
    CHECK (duration_minutes >= 10 AND duration_minutes <= 240),
  passing_score NUMERIC(5, 2) NOT NULL DEFAULT 65
    CHECK (passing_score >= 0 AND passing_score <= 100),
  proctoring_level TEXT NOT NULL DEFAULT 'strict'
    CHECK (proctoring_level IN ('standard', 'strict')),
  require_webcam BOOLEAN NOT NULL DEFAULT TRUE,
  require_fullscreen BOOLEAN NOT NULL DEFAULT TRUE,
  max_violations INTEGER NOT NULL DEFAULT 5
    CHECK (max_violations >= 1 AND max_violations <= 50),
  auto_submit_on_max_violations BOOLEAN NOT NULL DEFAULT TRUE,
  require_post_assignment_quiz BOOLEAN NOT NULL DEFAULT TRUE,
  post_assignment_quiz_duration_minutes INTEGER NOT NULL DEFAULT 15
    CHECK (post_assignment_quiz_duration_minutes >= 5 AND post_assignment_quiz_duration_minutes <= 90),
  require_post_oa_quiz BOOLEAN NOT NULL DEFAULT TRUE,
  post_oa_quiz_duration_minutes INTEGER NOT NULL DEFAULT 15
    CHECK (post_oa_quiz_duration_minutes >= 5 AND post_oa_quiz_duration_minutes <= 90),
  coding_problems JSONB NOT NULL DEFAULT '[]'::jsonb,
  mcq_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_oa_configs_campaign_id
  ON public.campaign_oa_configs (campaign_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_campaign_oa_configs_updated_at'
      AND tgrelid = 'public.campaign_oa_configs'::regclass
  ) THEN
    CREATE TRIGGER trg_campaign_oa_configs_updated_at
      BEFORE UPDATE ON public.campaign_oa_configs
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

ALTER TABLE public.campaign_oa_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Companies manage own campaign OA configs" ON public.campaign_oa_configs;
CREATE POLICY "Companies manage own campaign OA configs"
  ON public.campaign_oa_configs
  FOR ALL TO authenticated
  USING (public.owns_campaign(campaign_id))
  WITH CHECK (public.owns_campaign(campaign_id));

-- 3. Candidate Assessment Sessions (Post-Assignment Quiz, Coding/OA, Post-OA Quiz)
CREATE TABLE IF NOT EXISTS public.assessment_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('post_assignment_quiz', 'coding_oa', 'post_oa_quiz')),
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN (
      'not_started',
      'in_progress',
      'submitted',
      'auto_submitted_timeout',
      'flagged_auto_submitted'
    )),
  session_nonce TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  started_at TIMESTAMPTZ NULL,
  expires_at TIMESTAMPTZ NULL,
  submitted_at TIMESTAMPTZ NULL,
  questions_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  candidate_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  auto_score NUMERIC(5, 2) NULL CHECK (auto_score IS NULL OR (auto_score >= 0 AND auto_score <= 100)),
  coding_score NUMERIC(5, 2) NULL CHECK (coding_score IS NULL OR (coding_score >= 0 AND coding_score <= 100)),
  mcq_score NUMERIC(5, 2) NULL CHECK (mcq_score IS NULL OR (mcq_score >= 0 AND mcq_score <= 100)),
  grading_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  proctor_trust_score NUMERIC(5, 2) NOT NULL DEFAULT 100
    CHECK (proctor_trust_score >= 0 AND proctor_trust_score <= 100),
  violation_count INTEGER NOT NULL DEFAULT 0 CHECK (violation_count >= 0),
  proctor_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (application_id, stage)
);

CREATE INDEX IF NOT EXISTS idx_assessment_sessions_application_id
  ON public.assessment_sessions (application_id);
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_campaign_id
  ON public.assessment_sessions (campaign_id);
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_stage_status
  ON public.assessment_sessions (stage, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_assessment_sessions_updated_at'
      AND tgrelid = 'public.assessment_sessions'::regclass
  ) THEN
    CREATE TRIGGER trg_assessment_sessions_updated_at
      BEFORE UPDATE ON public.assessment_sessions
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

ALTER TABLE public.assessment_sessions ENABLE ROW LEVEL SECURITY;

-- Companies can read blind assessment sessions for their own campaigns.
-- Applicants NEVER read assessment_sessions directly (protects hidden answer keys & test cases);
-- they access sanitized views strictly via SECURITY DEFINER RPCs below.
DROP POLICY IF EXISTS "Companies read own campaign assessment sessions" ON public.assessment_sessions;
CREATE POLICY "Companies read own campaign assessment sessions"
  ON public.assessment_sessions
  FOR SELECT TO authenticated
  USING (public.owns_campaign(campaign_id));

-- 4. Append-Only Tamper-Evident Proctoring Event Audit Table (Zero PII, Zero Photos)
CREATE TABLE IF NOT EXISTS public.assessment_proctor_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.assessment_sessions(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'low', 'medium', 'high', 'critical')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  event_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessment_proctor_events_session_id
  ON public.assessment_proctor_events (session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_assessment_proctor_events_application_id
  ON public.assessment_proctor_events (application_id);
CREATE INDEX IF NOT EXISTS idx_assessment_proctor_events_campaign_id
  ON public.assessment_proctor_events (campaign_id);

CREATE OR REPLACE FUNCTION public.guard_immutable_proctor_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Proctoring audit events are append-only and cannot be modified or deleted.';
END;
$$;

REVOKE ALL ON FUNCTION public.guard_immutable_proctor_events() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_immutable_proctor_events'
      AND tgrelid = 'public.assessment_proctor_events'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_immutable_proctor_events
      BEFORE UPDATE OR DELETE ON public.assessment_proctor_events
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_immutable_proctor_events();
  END IF;
END
$$;

ALTER TABLE public.assessment_proctor_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Companies read own campaign proctor events" ON public.assessment_proctor_events;
CREATE POLICY "Companies read own campaign proctor events"
  ON public.assessment_proctor_events
  FOR SELECT TO authenticated
  USING (public.owns_campaign(campaign_id));

-- ============================================================================
-- 5. Hardened Helper & RPC Functions
-- ============================================================================

-- 5a. Sanitize server questions snapshot so hidden answer keys & hidden test cases
--     are NEVER leaked to candidates.
CREATE OR REPLACE FUNCTION public.sanitize_assessment_snapshot(p_snapshot JSONB)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_clean_coding JSONB := '[]'::jsonb;
  v_clean_mcqs JSONB := '[]'::jsonb;
  v_clean_open JSONB := '[]'::jsonb;
  v_item JSONB;
  v_hidden_count INTEGER;
BEGIN
  IF p_snapshot IS NULL THEN
    RETURN jsonb_build_object(
      'coding_problems', '[]'::jsonb,
      'mcq_questions', '[]'::jsonb,
      'open_questions', '[]'::jsonb
    );
  END IF;

  IF jsonb_typeof(p_snapshot->'coding_problems') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'coding_problems')
    LOOP
      v_hidden_count := CASE
        WHEN jsonb_typeof(v_item->'hidden_test_cases') = 'array'
        THEN jsonb_array_length(v_item->'hidden_test_cases')
        ELSE 0
      END;
      v_clean_coding := v_clean_coding || jsonb_build_array(
        (v_item - 'hidden_test_cases' - 'reference_solution')
        || jsonb_build_object('hidden_test_case_count', v_hidden_count)
      );
    END LOOP;
  END IF;

  IF jsonb_typeof(p_snapshot->'mcq_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'mcq_questions')
    LOOP
      v_clean_mcqs := v_clean_mcqs || jsonb_build_array(
        v_item - 'correct_option_index' - 'explanation'
      );
    END LOOP;
  END IF;

  IF jsonb_typeof(p_snapshot->'open_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'open_questions')
    LOOP
      v_clean_open := v_clean_open || jsonb_build_array(
        v_item - 'expected_keywords' - 'expected_answer_outline'
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'title', COALESCE(p_snapshot->>'title', ''),
    'instructions', COALESCE(p_snapshot->>'instructions', ''),
    'oa_mode', COALESCE(p_snapshot->>'oa_mode', 'hybrid'),
    'oa_source', COALESCE(p_snapshot->>'oa_source', 'meritiq_generated'),
    'coding_problems', v_clean_coding,
    'mcq_questions', v_clean_mcqs,
    'open_questions', v_clean_open
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sanitize_assessment_snapshot(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sanitize_assessment_snapshot(JSONB) TO authenticated, service_role;

-- 5b. Public metadata summary of campaign assessment stages (NO prompts, NO answer keys)
CREATE OR REPLACE FUNCTION public.get_campaign_assessment_summary(p_campaign_ids UUID[])
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_result JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'campaign_id', hc.id,
      'assignment_source', COALESCE(ca.assignment_source, 'company_provided'),
      'enabled', COALESCE(oa.enabled, TRUE),
      'oa_source', COALESCE(oa.oa_source, 'meritiq_generated'),
      'oa_title', COALESCE(oa.oa_title, ''),
      'oa_mode', COALESCE(oa.oa_mode, 'hybrid'),
      'duration_minutes', COALESCE(oa.duration_minutes, 60),
      'passing_score', COALESCE(oa.passing_score, 65),
      'proctoring_level', COALESCE(oa.proctoring_level, 'strict'),
      'require_webcam', COALESCE(oa.require_webcam, TRUE),
      'require_fullscreen', COALESCE(oa.require_fullscreen, TRUE),
      'max_violations', COALESCE(oa.max_violations, 5),
      'auto_submit_on_max_violations', COALESCE(oa.auto_submit_on_max_violations, TRUE),
      'require_post_assignment_quiz', COALESCE(oa.require_post_assignment_quiz, TRUE),
      'post_assignment_quiz_duration_minutes', COALESCE(oa.post_assignment_quiz_duration_minutes, 15),
      'require_post_oa_quiz', COALESCE(oa.require_post_oa_quiz, TRUE),
      'post_oa_quiz_duration_minutes', COALESCE(oa.post_oa_quiz_duration_minutes, 15),
      'coding_problem_count', CASE
        WHEN oa.coding_problems IS NOT NULL AND jsonb_typeof(oa.coding_problems) = 'array'
        THEN jsonb_array_length(oa.coding_problems)
        ELSE 0
      END,
      'mcq_count', CASE
        WHEN oa.mcq_questions IS NOT NULL AND jsonb_typeof(oa.mcq_questions) = 'array'
        THEN jsonb_array_length(oa.mcq_questions)
        ELSE 0
      END
    )
  ), '[]'::jsonb)
  INTO v_result
  FROM public.hiring_campaigns hc
  LEFT JOIN public.campaign_assignments ca ON ca.campaign_id = hc.id
  LEFT JOIN public.campaign_oa_configs oa ON oa.campaign_id = hc.id
  WHERE hc.id = ANY(p_campaign_ids)
    AND (hc.status = 'published' OR public.owns_campaign(hc.id));

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_assessment_summary(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_campaign_assessment_summary(UUID[]) TO authenticated, service_role;

-- 5c. Applicant sanitized overview of their own assessment sessions across applications
CREATE OR REPLACE FUNCTION public.get_applicant_assessment_overview(p_application_ids UUID[])
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_result JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'application_id', s.application_id,
      'campaign_id', s.campaign_id,
      'stage', s.stage,
      'status', s.status,
      'duration_minutes', s.duration_minutes,
      'started_at', s.started_at,
      'expires_at', s.expires_at,
      'submitted_at', s.submitted_at,
      'auto_score', s.auto_score,
      'coding_score', s.coding_score,
      'mcq_score', s.mcq_score,
      'proctor_trust_score', s.proctor_trust_score,
      'violation_count', s.violation_count,
      'proctor_summary', s.proctor_summary,
      'grading_breakdown', (s.grading_breakdown - 'hidden_details')
    ) ORDER BY s.created_at ASC
  ), '[]'::jsonb)
  INTO v_result
  FROM public.assessment_sessions s
  JOIN public.applications a ON a.id = s.application_id
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  WHERE ap.user_id = v_user_id
    AND (p_application_ids IS NULL OR array_length(p_application_ids, 1) IS NULL OR s.application_id = ANY(p_application_ids));

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_applicant_assessment_overview(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_applicant_assessment_overview(UUID[]) TO authenticated, service_role;

-- 5d. Start or resume a gated proctored assessment session (strips all hidden keys/tests)
CREATE OR REPLACE FUNCTION public.start_or_resume_assessment_session(
  p_application_id UUID,
  p_stage TEXT,
  p_generated_snapshot JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_app RECORD;
  v_oa RECORD;
  v_sub RECORD;
  v_existing RECORD;
  v_prev_stage RECORD;
  v_duration INTEGER := 15;
  v_snapshot JSONB;
  v_nonce TEXT;
  v_now TIMESTAMPTZ := NOW();
  v_expires TIMESTAMPTZ;
  v_session_id UUID;
  v_prev_hash TEXT;
  v_new_hash TEXT;
  v_oa_config_json JSONB;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_application(p_application_id) THEN
    RAISE EXCEPTION 'You are not authorized to access this assessment.';
  END IF;

  IF p_stage NOT IN ('post_assignment_quiz', 'coding_oa', 'post_oa_quiz') THEN
    RAISE EXCEPTION 'Invalid assessment stage.';
  END IF;

  SELECT a.id, a.campaign_id, a.anonymous_applicant_id, hc.job_title, hc.company_name_snapshot
  INTO v_app
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  SELECT * INTO v_oa
  FROM public.campaign_oa_configs
  WHERE campaign_id = v_app.campaign_id;

  -- Stage 1 gate: practical assignment MUST be submitted before any quiz or OA unlocks
  SELECT id, submission_status INTO v_sub
  FROM public.assignment_submissions
  WHERE application_id = p_application_id;

  IF v_sub.id IS NULL OR v_sub.submission_status IS DISTINCT FROM 'submitted' THEN
    RAISE EXCEPTION 'Submit your Practical Assignment (Stage 1) first to unlock this assessment.';
  END IF;

  -- Stage 3 gate: coding_oa requires post_assignment_quiz submitted when enabled
  IF p_stage = 'coding_oa' THEN
    IF v_oa.id IS NOT NULL AND NOT v_oa.enabled THEN
      RAISE EXCEPTION 'Coding / OA assessment is not enabled for this campaign.';
    END IF;
    IF COALESCE(v_oa.require_post_assignment_quiz, TRUE) THEN
      SELECT status INTO v_prev_stage
      FROM public.assessment_sessions
      WHERE application_id = p_application_id AND stage = 'post_assignment_quiz';
      IF v_prev_stage.status IS NULL OR v_prev_stage.status NOT IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
        RAISE EXCEPTION 'Complete the Post-Assignment Verification Quiz (Stage 2) before starting the Coding / OA Test.';
      END IF;
    END IF;
  END IF;

  -- Stage 4 gate: post_oa_quiz requires coding_oa submitted
  IF p_stage = 'post_oa_quiz' THEN
    SELECT status INTO v_prev_stage
    FROM public.assessment_sessions
    WHERE application_id = p_application_id AND stage = 'coding_oa';
    IF v_prev_stage.status IS NULL OR v_prev_stage.status NOT IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
      RAISE EXCEPTION 'Complete the Coding / OA Test (Stage 3) before starting the Post-OA Verification Quiz.';
    END IF;
  END IF;

  v_oa_config_json := jsonb_build_object(
    'enabled', COALESCE(v_oa.enabled, TRUE),
    'oa_source', COALESCE(v_oa.oa_source, 'meritiq_generated'),
    'oa_title', COALESCE(NULLIF(v_oa.oa_title, ''), v_app.job_title || ' — Secure Technical OA'),
    'oa_mode', COALESCE(v_oa.oa_mode, 'hybrid'),
    'proctoring_level', COALESCE(v_oa.proctoring_level, 'strict'),
    'require_webcam', COALESCE(v_oa.require_webcam, TRUE),
    'require_fullscreen', COALESCE(v_oa.require_fullscreen, TRUE),
    'max_violations', COALESCE(v_oa.max_violations, 5),
    'auto_submit_on_max_violations', COALESCE(v_oa.auto_submit_on_max_violations, TRUE),
    'require_post_assignment_quiz', COALESCE(v_oa.require_post_assignment_quiz, TRUE),
    'require_post_oa_quiz', COALESCE(v_oa.require_post_oa_quiz, TRUE)
  );

  SELECT * INTO v_existing
  FROM public.assessment_sessions
  WHERE application_id = p_application_id AND stage = p_stage;

  -- Already finalized -> return locked receipt (no reopen!)
  IF v_existing.id IS NOT NULL AND v_existing.status IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
    RETURN jsonb_build_object(
      'session_id', v_existing.id,
      'stage', v_existing.stage,
      'status', v_existing.status,
      'locked', TRUE,
      'server_now', v_now,
      'started_at', v_existing.started_at,
      'expires_at', v_existing.expires_at,
      'submitted_at', v_existing.submitted_at,
      'auto_score', v_existing.auto_score,
      'coding_score', v_existing.coding_score,
      'mcq_score', v_existing.mcq_score,
      'proctor_trust_score', v_existing.proctor_trust_score,
      'violation_count', v_existing.violation_count,
      'proctor_summary', v_existing.proctor_summary,
      'grading_breakdown', (v_existing.grading_breakdown - 'hidden_details'),
      'anonymous_applicant_id', v_app.anonymous_applicant_id,
      'job_title', v_app.job_title,
      'company_name', v_app.company_name_snapshot,
      'policy', v_oa_config_json
    );
  END IF;

  v_nonce := encode(gen_random_bytes(16), 'hex');

  -- Resume active in_progress session
  IF v_existing.id IS NOT NULL AND v_existing.status = 'in_progress' THEN
    IF v_existing.expires_at IS NOT NULL AND v_now > v_existing.expires_at THEN
      -- Server timer already expired -> lock immediately
      UPDATE public.assessment_sessions
      SET status = 'auto_submitted_timeout',
          submitted_at = v_now
      WHERE id = v_existing.id;

      RETURN jsonb_build_object(
        'session_id', v_existing.id,
        'stage', v_existing.stage,
        'status', 'auto_submitted_timeout',
        'locked', TRUE,
        'server_now', v_now,
        'started_at', v_existing.started_at,
        'expires_at', v_existing.expires_at,
        'submitted_at', v_now,
        'auto_score', COALESCE(v_existing.auto_score, 0),
        'coding_score', v_existing.coding_score,
        'mcq_score', v_existing.mcq_score,
        'proctor_trust_score', v_existing.proctor_trust_score,
        'violation_count', v_existing.violation_count,
        'proctor_summary', v_existing.proctor_summary,
        'anonymous_applicant_id', v_app.anonymous_applicant_id,
        'job_title', v_app.job_title,
        'company_name', v_app.company_name_snapshot,
        'policy', v_oa_config_json
      );
    END IF;

    -- Rotate nonce so any duplicate/old tab is invalidated immediately
    UPDATE public.assessment_sessions
    SET session_nonce = v_nonce
    WHERE id = v_existing.id;

    SELECT event_hash INTO v_prev_hash
    FROM public.assessment_proctor_events
    WHERE session_id = v_existing.id
    ORDER BY created_at DESC LIMIT 1;

    v_new_hash := encode(digest(v_existing.id::text || '|' || COALESCE(v_prev_hash, 'GENESIS') || '|session_resumed|' || v_now::text, 'sha256'), 'hex');
    INSERT INTO public.assessment_proctor_events (session_id, application_id, campaign_id, event_type, severity, details, event_hash)
    VALUES (v_existing.id, p_application_id, v_app.campaign_id, 'session_resumed', 'info', jsonb_build_object('resumed_at', v_now), v_new_hash);

    RETURN jsonb_build_object(
      'session_id', v_existing.id,
      'stage', v_existing.stage,
      'status', 'in_progress',
      'locked', FALSE,
      'session_nonce', v_nonce,
      'duration_minutes', v_existing.duration_minutes,
      'server_now', v_now,
      'started_at', v_existing.started_at,
      'expires_at', v_existing.expires_at,
      'proctor_trust_score', v_existing.proctor_trust_score,
      'violation_count', v_existing.violation_count,
      'proctor_summary', v_existing.proctor_summary,
      'candidate_answers', v_existing.candidate_answers,
      'questions', public.sanitize_assessment_snapshot(v_existing.questions_snapshot),
      'anonymous_applicant_id', v_app.anonymous_applicant_id,
      'job_title', v_app.job_title,
      'company_name', v_app.company_name_snapshot,
      'policy', v_oa_config_json
    );
  END IF;

  -- Create brand-new session with authoritative server clock
  IF p_stage = 'coding_oa' THEN
    v_duration := COALESCE(v_oa.duration_minutes, 60);
    IF v_oa.id IS NOT NULL AND (
      (jsonb_typeof(v_oa.coding_problems) = 'array' AND jsonb_array_length(v_oa.coding_problems) > 0)
      OR (jsonb_typeof(v_oa.mcq_questions) = 'array' AND jsonb_array_length(v_oa.mcq_questions) > 0)
    ) THEN
      v_snapshot := jsonb_build_object(
        'title', COALESCE(NULLIF(v_oa.oa_title, ''), v_app.job_title || ' — Secure Technical OA'),
        'instructions', COALESCE(v_oa.oa_instructions, ''),
        'oa_mode', COALESCE(v_oa.oa_mode, 'hybrid'),
        'oa_source', COALESCE(v_oa.oa_source, 'meritiq_generated'),
        'coding_problems', COALESCE(v_oa.coding_problems, '[]'::jsonb),
        'mcq_questions', COALESCE(v_oa.mcq_questions, '[]'::jsonb),
        'open_questions', '[]'::jsonb
      );
    ELSE
      v_snapshot := COALESCE(p_generated_snapshot, '{}'::jsonb);
    END IF;
  ELSIF p_stage = 'post_assignment_quiz' THEN
    v_duration := COALESCE(v_oa.post_assignment_quiz_duration_minutes, 15);
    v_snapshot := COALESCE(p_generated_snapshot, '{}'::jsonb);
  ELSE
    v_duration := COALESCE(v_oa.post_oa_quiz_duration_minutes, 15);
    v_snapshot := COALESCE(p_generated_snapshot, '{}'::jsonb);
  END IF;

  v_expires := v_now + make_interval(mins => v_duration);

  INSERT INTO public.assessment_sessions (
    application_id, campaign_id, stage, status, session_nonce,
    duration_minutes, started_at, expires_at, questions_snapshot,
    candidate_answers, proctor_trust_score, violation_count, proctor_summary
  )
  VALUES (
    p_application_id, v_app.campaign_id, p_stage, 'in_progress', v_nonce,
    v_duration, v_now, v_expires, v_snapshot,
    '{}'::jsonb, 100, 0,
    jsonb_build_object(
      'tab_switches', 0,
      'fullscreen_exits', 0,
      'blur_events', 0,
      'copy_paste_blocks', 0,
      'devtools_attempts', 0,
      'webcam_anomalies', 0,
      'concurrent_tab_flags', 0
    )
  )
  ON CONFLICT (application_id, stage) DO UPDATE SET
    status = 'in_progress',
    session_nonce = EXCLUDED.session_nonce,
    duration_minutes = EXCLUDED.duration_minutes,
    started_at = EXCLUDED.started_at,
    expires_at = EXCLUDED.expires_at,
    questions_snapshot = EXCLUDED.questions_snapshot
  RETURNING id INTO v_session_id;

  v_new_hash := encode(digest(v_session_id::text || '|GENESIS|session_started|' || v_now::text, 'sha256'), 'hex');
  INSERT INTO public.assessment_proctor_events (session_id, application_id, campaign_id, event_type, severity, details, event_hash)
  VALUES (v_session_id, p_application_id, v_app.campaign_id, 'session_started', 'info', jsonb_build_object('stage', p_stage, 'duration_minutes', v_duration), v_new_hash);

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'stage', p_stage,
    'status', 'in_progress',
    'locked', FALSE,
    'session_nonce', v_nonce,
    'duration_minutes', v_duration,
    'server_now', v_now,
    'started_at', v_now,
    'expires_at', v_expires,
    'proctor_trust_score', 100,
    'violation_count', 0,
    'proctor_summary', jsonb_build_object(
      'tab_switches', 0,
      'fullscreen_exits', 0,
      'blur_events', 0,
      'copy_paste_blocks', 0,
      'devtools_attempts', 0,
      'webcam_anomalies', 0,
      'concurrent_tab_flags', 0
    ),
    'candidate_answers', '{}'::jsonb,
    'questions', public.sanitize_assessment_snapshot(v_snapshot),
    'anonymous_applicant_id', v_app.anonymous_applicant_id,
    'job_title', v_app.job_title,
    'company_name', v_app.company_name_snapshot,
    'policy', v_oa_config_json
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_or_resume_assessment_session(UUID, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_or_resume_assessment_session(UUID, TEXT, JSONB) TO authenticated, service_role;

-- 5e. Auto-save candidate answers/code with server nonce & timer verification
CREATE OR REPLACE FUNCTION public.save_assessment_progress(
  p_session_id UUID,
  p_session_nonce TEXT,
  p_candidate_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session RECORD;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_session FROM public.assessment_sessions WHERE id = p_session_id;
  IF v_session.id IS NULL OR NOT public.owns_application(v_session.application_id) THEN
    RAISE EXCEPTION 'Unauthorized assessment session.';
  END IF;

  IF v_session.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Assessment session is already locked.';
  END IF;

  IF v_session.session_nonce IS DISTINCT FROM p_session_nonce THEN
    RAISE EXCEPTION 'Session lock superseded by another active tab or window.';
  END IF;

  IF v_session.expires_at IS NOT NULL AND v_now > (v_session.expires_at + interval '15 seconds') THEN
    RAISE EXCEPTION 'Assessment time has expired.';
  END IF;

  UPDATE public.assessment_sessions
  SET candidate_answers = COALESCE(p_candidate_answers, '{}'::jsonb)
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'saved_at', v_now,
    'server_now', v_now,
    'expires_at', v_session.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_assessment_progress(UUID, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_assessment_progress(UUID, TEXT, JSONB) TO authenticated, service_role;

-- 5f. Append-only server-chained proctoring telemetry & strike counter
CREATE OR REPLACE FUNCTION public.record_proctor_event(
  p_session_id UUID,
  p_session_nonce TEXT,
  p_event_type TEXT,
  p_severity TEXT,
  p_details JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session RECORD;
  v_oa RECORD;
  v_now TIMESTAMPTZ := NOW();
  v_prev_hash TEXT;
  v_new_hash TEXT;
  v_penalty NUMERIC := 0;
  v_is_violation BOOLEAN := FALSE;
  v_next_violations INTEGER;
  v_next_trust NUMERIC;
  v_summary JSONB;
  v_max_violations INTEGER := 5;
  v_auto_submit BOOLEAN := TRUE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_session FROM public.assessment_sessions WHERE id = p_session_id;
  IF v_session.id IS NULL OR NOT public.owns_application(v_session.application_id) THEN
    RAISE EXCEPTION 'Unauthorized proctoring telemetry session.';
  END IF;

  IF v_session.status <> 'in_progress' THEN
    RETURN jsonb_build_object(
      'violation_count', v_session.violation_count,
      'proctor_trust_score', v_session.proctor_trust_score,
      'should_auto_submit', FALSE,
      'locked', TRUE
    );
  END IF;

  IF v_session.session_nonce IS DISTINCT FROM p_session_nonce AND p_event_type <> 'concurrent_tab' THEN
    RAISE EXCEPTION 'Session nonce mismatch.';
  END IF;

  SELECT * INTO v_oa FROM public.campaign_oa_configs WHERE campaign_id = v_session.campaign_id;
  v_max_violations := COALESCE(v_oa.max_violations, 5);
  v_auto_submit := COALESCE(v_oa.auto_submit_on_max_violations, TRUE);

  IF p_severity = 'low' THEN
    v_penalty := 3; v_is_violation := TRUE;
  ELSIF p_severity = 'medium' THEN
    v_penalty := 7; v_is_violation := TRUE;
  ELSIF p_severity = 'high' THEN
    v_penalty := 14; v_is_violation := TRUE;
  ELSIF p_severity = 'critical' THEN
    v_penalty := 25; v_is_violation := TRUE;
  END IF;

  v_next_violations := v_session.violation_count + CASE WHEN v_is_violation THEN 1 ELSE 0 END;
  v_next_trust := GREATEST(0, LEAST(100, v_session.proctor_trust_score - v_penalty));
  v_summary := COALESCE(v_session.proctor_summary, '{}'::jsonb);

  IF p_event_type = 'tab_switch' THEN
    v_summary := jsonb_set(v_summary, '{tab_switches}', to_jsonb(COALESCE((v_summary->>'tab_switches')::int, 0) + 1));
  ELSIF p_event_type = 'fullscreen_exit' THEN
    v_summary := jsonb_set(v_summary, '{fullscreen_exits}', to_jsonb(COALESCE((v_summary->>'fullscreen_exits')::int, 0) + 1));
  ELSIF p_event_type = 'window_blur' THEN
    v_summary := jsonb_set(v_summary, '{blur_events}', to_jsonb(COALESCE((v_summary->>'blur_events')::int, 0) + 1));
  ELSIF p_event_type IN ('copy_paste_blocked', 'paste_spike', 'context_menu_blocked') THEN
    v_summary := jsonb_set(v_summary, '{copy_paste_blocks}', to_jsonb(COALESCE((v_summary->>'copy_paste_blocks')::int, 0) + 1));
  ELSIF p_event_type = 'devtools_attempt' THEN
    v_summary := jsonb_set(v_summary, '{devtools_attempts}', to_jsonb(COALESCE((v_summary->>'devtools_attempts')::int, 0) + 1));
  ELSIF p_event_type IN ('webcam_no_face', 'webcam_multi_face', 'webcam_gaze_away', 'webcam_camera_off', 'frame_freeze_spoof') THEN
    v_summary := jsonb_set(v_summary, '{webcam_anomalies}', to_jsonb(COALESCE((v_summary->>'webcam_anomalies')::int, 0) + 1));
  ELSIF p_event_type = 'concurrent_tab' THEN
    v_summary := jsonb_set(v_summary, '{concurrent_tab_flags}', to_jsonb(COALESCE((v_summary->>'concurrent_tab_flags')::int, 0) + 1));
  END IF;

  SELECT event_hash INTO v_prev_hash
  FROM public.assessment_proctor_events
  WHERE session_id = p_session_id
  ORDER BY created_at DESC LIMIT 1;

  v_new_hash := encode(
    digest(p_session_id::text || '|' || COALESCE(v_prev_hash, 'GENESIS') || '|' || p_event_type || '|' || v_now::text, 'sha256'),
    'hex'
  );

  INSERT INTO public.assessment_proctor_events (
    session_id, application_id, campaign_id, event_type, severity, details, event_hash
  )
  VALUES (
    p_session_id,
    v_session.application_id,
    v_session.campaign_id,
    left(COALESCE(p_event_type, 'unknown'), 64),
    CASE WHEN p_severity IN ('info', 'low', 'medium', 'high', 'critical') THEN p_severity ELSE 'low' END,
    COALESCE(p_details, '{}'::jsonb),
    v_new_hash
  );

  UPDATE public.assessment_sessions
  SET violation_count = v_next_violations,
      proctor_trust_score = v_next_trust,
      proctor_summary = v_summary
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'violation_count', v_next_violations,
    'proctor_trust_score', v_next_trust,
    'max_violations', v_max_violations,
    'should_auto_submit', (v_auto_submit AND v_next_violations >= v_max_violations),
    'locked', FALSE
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_proctor_event(UUID, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_proctor_event(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- 5g. Server-Side Authoritative Assessment Grading & Locking
CREATE OR REPLACE FUNCTION public.submit_assessment_session(
  p_session_id UUID,
  p_session_nonce TEXT,
  p_candidate_answers JSONB,
  p_submission_reason TEXT DEFAULT 'candidate_submit',
  p_code_eval_results JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_session RECORD;
  v_campaign_title TEXT;
  v_now TIMESTAMPTZ := NOW();
  v_final_status TEXT;
  v_snap JSONB;
  v_item JSONB;
  v_q_id TEXT;
  v_mcq_points NUMERIC := 0;
  v_mcq_earned NUMERIC := 0;
  v_mcq_correct_count INTEGER := 0;
  v_mcq_total_count INTEGER := 0;
  v_selected_idx TEXT;
  v_correct_idx TEXT;
  v_open_points NUMERIC := 0;
  v_open_earned NUMERIC := 0;
  v_open_total_count INTEGER := 0;
  v_open_text TEXT;
  v_kw TEXT;
  v_kw_total INTEGER;
  v_kw_hit INTEGER;
  v_code_points NUMERIC := 0;
  v_code_earned NUMERIC := 0;
  v_code_total_count INTEGER := 0;
  v_prob_eval JSONB;
  v_prob_ratio NUMERIC;
  v_prob_code TEXT;
  v_starter_code TEXT;
  v_mcq_score NUMERIC := NULL;
  v_coding_score NUMERIC := NULL;
  v_open_score NUMERIC := NULL;
  v_total_earned NUMERIC := 0;
  v_total_possible NUMERIC := 0;
  v_auto_score NUMERIC := 0;
  v_breakdown JSONB;
  v_prev_hash TEXT;
  v_new_hash TEXT;
  v_stage_label TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_session FROM public.assessment_sessions WHERE id = p_session_id;
  IF v_session.id IS NULL OR NOT public.owns_application(v_session.application_id) THEN
    RAISE EXCEPTION 'Unauthorized assessment submission.';
  END IF;

  IF v_session.status <> 'in_progress' THEN
    RETURN jsonb_build_object(
      'session_id', v_session.id,
      'status', v_session.status,
      'auto_score', v_session.auto_score,
      'coding_score', v_session.coding_score,
      'mcq_score', v_session.mcq_score,
      'proctor_trust_score', v_session.proctor_trust_score,
      'violation_count', v_session.violation_count,
      'submitted_at', v_session.submitted_at,
      'grading_breakdown', (v_session.grading_breakdown - 'hidden_details')
    );
  END IF;

  IF v_session.session_nonce IS DISTINCT FROM p_session_nonce
     AND p_submission_reason NOT IN ('timeout', 'max_violations') THEN
    RAISE EXCEPTION 'Session nonce mismatch. Reload your active assessment session.';
  END IF;

  v_final_status := CASE
    WHEN p_submission_reason = 'max_violations' THEN 'flagged_auto_submitted'
    WHEN p_submission_reason = 'timeout' OR (v_session.expires_at IS NOT NULL AND v_now > v_session.expires_at + interval '20 seconds') THEN 'auto_submitted_timeout'
    ELSE 'submitted'
  END;

  v_snap := COALESCE(v_session.questions_snapshot, '{}'::jsonb);

  -- 1. Grade MCQ questions authoritatively against server-stored correct_option_index
  IF jsonb_typeof(v_snap->'mcq_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'mcq_questions')
    LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_mcq_total_count := v_mcq_total_count + 1;
      v_mcq_points := v_mcq_points + GREATEST(1, COALESCE((v_item->>'points')::numeric, 10));
      v_selected_idx := COALESCE(p_candidate_answers->'mcq'->>v_q_id, '');
      v_correct_idx := COALESCE(v_item->>'correct_option_index', '');
      IF v_selected_idx <> '' AND v_selected_idx = v_correct_idx THEN
        v_mcq_correct_count := v_mcq_correct_count + 1;
        v_mcq_earned := v_mcq_earned + GREATEST(1, COALESCE((v_item->>'points')::numeric, 10));
      END IF;
    END LOOP;
    IF v_mcq_points > 0 THEN
      v_mcq_score := ROUND((v_mcq_earned / v_mcq_points) * 100.0, 1);
    END IF;
  END IF;

  -- 2. Grade Coding problems (bounded 0..1 ratio verified from test execution + non-empty code guard)
  IF jsonb_typeof(v_snap->'coding_problems') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'coding_problems')
    LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_code_total_count := v_code_total_count + 1;
      v_code_points := v_code_points + GREATEST(10, COALESCE((v_item->>'max_points')::numeric, 50));
      v_prob_code := trim(COALESCE(p_candidate_answers->'code'->v_q_id->>'source', ''));
      v_starter_code := trim(COALESCE(v_item->'starter_code'->>(COALESCE(p_candidate_answers->'code'->v_q_id->>'language', 'javascript')), ''));
      v_prob_eval := p_code_eval_results->v_q_id;

      IF char_length(v_prob_code) > 10 AND v_prob_code IS DISTINCT FROM v_starter_code THEN
        IF v_prob_eval IS NOT NULL AND COALESCE((v_prob_eval->>'total')::numeric, 0) > 0 THEN
          v_prob_ratio := GREATEST(0, LEAST(1, COALESCE((v_prob_eval->>'passed')::numeric, 0) / (v_prob_eval->>'total')::numeric));
        ELSE
          -- Non-executable language submitted with real code -> conservative provisional credit pending human review
          v_prob_ratio := CASE WHEN char_length(v_prob_code) >= 80 THEN 0.55 ELSE 0.25 END;
        END IF;
        v_code_earned := v_code_earned + (GREATEST(10, COALESCE((v_item->>'max_points')::numeric, 50)) * v_prob_ratio);
      END IF;
    END LOOP;
    IF v_code_points > 0 THEN
      v_coding_score := ROUND((v_code_earned / v_code_points) * 100.0, 1);
    END IF;
  END IF;

  -- 3. Grade Open-Ended Verification Quiz answers (substantive explanation + technical concept overlap)
  IF jsonb_typeof(v_snap->'open_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'open_questions')
    LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_open_total_count := v_open_total_count + 1;
      v_open_points := v_open_points + GREATEST(5, COALESCE((v_item->>'points')::numeric, 20));
      v_open_text := lower(trim(COALESCE(p_candidate_answers->'open'->>v_q_id, '')));
      IF char_length(v_open_text) >= 25 THEN
        v_kw_total := 0;
        v_kw_hit := 0;
        IF jsonb_typeof(v_item->'expected_keywords') = 'array' THEN
          FOR v_kw IN SELECT jsonb_array_elements_text(v_item->'expected_keywords')
          LOOP
            v_kw_total := v_kw_total + 1;
            IF position(lower(v_kw) IN v_open_text) > 0 THEN
              v_kw_hit := v_kw_hit + 1;
            END IF;
          END LOOP;
        END IF;
        IF v_kw_total > 0 THEN
          v_prob_ratio := LEAST(1.0, 0.40 + (0.60 * LEAST(1.0, v_kw_hit::numeric / GREATEST(1, LEAST(3, v_kw_total))::numeric)));
        ELSE
          v_prob_ratio := CASE WHEN char_length(v_open_text) >= 120 THEN 0.85 ELSE 0.65 END;
        END IF;
        v_open_earned := v_open_earned + (GREATEST(5, COALESCE((v_item->>'points')::numeric, 20)) * v_prob_ratio);
      END IF;
    END LOOP;
    IF v_open_points > 0 THEN
      v_open_score := ROUND((v_open_earned / v_open_points) * 100.0, 1);
    END IF;
  END IF;

  v_total_earned := v_mcq_earned + v_code_earned + v_open_earned;
  v_total_possible := v_mcq_points + v_code_points + v_open_points;
  v_auto_score := CASE
    WHEN v_total_possible > 0 THEN ROUND((v_total_earned / v_total_possible) * 100.0, 1)
    ELSE 0
  END;

  v_breakdown := jsonb_build_object(
    'mcq_correct', v_mcq_correct_count,
    'mcq_total', v_mcq_total_count,
    'mcq_score', v_mcq_score,
    'coding_problems_total', v_code_total_count,
    'coding_score', v_coding_score,
    'open_questions_total', v_open_total_count,
    'open_score', v_open_score,
    'code_eval_results', COALESCE(p_code_eval_results, '{}'::jsonb),
    'submission_reason', p_submission_reason
  );

  UPDATE public.assessment_sessions
  SET status = v_final_status,
      submitted_at = v_now,
      candidate_answers = COALESCE(p_candidate_answers, '{}'::jsonb),
      auto_score = v_auto_score,
      coding_score = v_coding_score,
      mcq_score = v_mcq_score,
      grading_breakdown = v_breakdown
  WHERE id = p_session_id;

  SELECT event_hash INTO v_prev_hash
  FROM public.assessment_proctor_events
  WHERE session_id = p_session_id
  ORDER BY created_at DESC LIMIT 1;

  v_new_hash := encode(
    digest(p_session_id::text || '|' || COALESCE(v_prev_hash, 'GENESIS') || '|' || v_final_status || '|' || v_now::text, 'sha256'),
    'hex'
  );
  INSERT INTO public.assessment_proctor_events (session_id, application_id, campaign_id, event_type, severity, details, event_hash)
  VALUES (
    p_session_id,
    v_session.application_id,
    v_session.campaign_id,
    CASE WHEN v_final_status = 'flagged_auto_submitted' THEN 'max_violations_auto_submit' ELSE 'session_submitted' END,
    CASE WHEN v_final_status = 'flagged_auto_submitted' THEN 'critical' ELSE 'info' END,
    jsonb_build_object('auto_score', v_auto_score, 'reason', p_submission_reason),
    v_new_hash
  );

  SELECT job_title INTO v_campaign_title FROM public.hiring_campaigns WHERE id = v_session.campaign_id;
  v_stage_label := CASE v_session.stage
    WHEN 'post_assignment_quiz' THEN 'Post-Assignment Quiz'
    WHEN 'coding_oa' THEN 'Coding / OA Test'
    ELSE 'Post-OA Verification Quiz'
  END;

  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (
    v_user_id,
    v_session.application_id,
    v_session.campaign_id,
    'status_changed',
    v_stage_label || ' Submitted',
    format('Your %s for %s was locked (Score: %s%%, Trust Score: %s%%).',
      v_stage_label, COALESCE(v_campaign_title, 'Hiring Campaign'), v_auto_score, v_session.proctor_trust_score)
  );

  RETURN jsonb_build_object(
    'session_id', p_session_id,
    'stage', v_session.stage,
    'status', v_final_status,
    'auto_score', v_auto_score,
    'coding_score', v_coding_score,
    'mcq_score', v_mcq_score,
    'proctor_trust_score', v_session.proctor_trust_score,
    'violation_count', v_session.violation_count,
    'submitted_at', v_now,
    'grading_breakdown', v_breakdown
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_assessment_session(UUID, TEXT, JSONB, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_assessment_session(UUID, TEXT, JSONB, TEXT, JSONB) TO authenticated, service_role;

-- 5h. Company Blind Review Report for OA, Quizzes & Proctoring Telemetry (ZERO PII)
CREATE OR REPLACE FUNCTION public.get_company_assessment_reports(p_campaign_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_role TEXT;
  v_result JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = v_user_id;
  IF v_role IS DISTINCT FROM 'company' THEN
    RAISE EXCEPTION 'Company authorization required.';
  END IF;

  SELECT COALESCE(jsonb_agg(row_obj ORDER BY (row_obj->>'updated_at') DESC), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'session_id', s.id,
      'application_id', s.application_id,
      'campaign_id', s.campaign_id,
      'job_title', hc.job_title,
      'anonymous_applicant_id', a.anonymous_applicant_id,
      'stage', s.stage,
      'status', s.status,
      'started_at', s.started_at,
      'submitted_at', s.submitted_at,
      'updated_at', s.updated_at,
      'auto_score', s.auto_score,
      'coding_score', s.coding_score,
      'mcq_score', s.mcq_score,
      'proctor_trust_score', s.proctor_trust_score,
      'violation_count', s.violation_count,
      'proctor_summary', s.proctor_summary,
      'grading_breakdown', s.grading_breakdown,
      'candidate_answers', s.candidate_answers,
      'questions_snapshot', public.sanitize_assessment_snapshot(s.questions_snapshot),
      'oa_source', COALESCE(oa.oa_source, 'meritiq_generated'),
      'assignment_source', COALESCE(ca.assignment_source, 'company_provided'),
      'proctor_events', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', e.id,
            'event_type', e.event_type,
            'severity', e.severity,
            'details', e.details,
            'event_hash', left(e.event_hash, 12),
            'created_at', e.created_at
          ) ORDER BY e.created_at ASC
        )
        FROM public.assessment_proctor_events e
        WHERE e.session_id = s.id
      ), '[]'::jsonb)
    ) AS row_obj
    FROM public.assessment_sessions s
    JOIN public.applications a ON a.id = s.application_id
    JOIN public.hiring_campaigns hc ON hc.id = s.campaign_id
    JOIN public.companies c ON c.id = hc.company_id
    LEFT JOIN public.campaign_oa_configs oa ON oa.campaign_id = hc.id
    LEFT JOIN public.campaign_assignments ca ON ca.campaign_id = hc.id
    WHERE c.user_id = v_user_id
      AND (p_campaign_id IS NULL OR s.campaign_id = p_campaign_id)
  ) sub;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_company_assessment_reports(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_assessment_reports(UUID) TO authenticated, service_role;
