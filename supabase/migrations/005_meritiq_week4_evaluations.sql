-- ============================================================================
-- MeritIQ — Week 4: AI Assignment Evaluation, Personalized Questions & Review
-- File: supabase/migrations/005_meritiq_week4_evaluations.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Does NOT drop existing tables, data, triggers, or policies.
--   * Creates: assignment_evaluations, personalized_questions,
--     candidate_question_responses, reviewer_evaluations.
--   * Enforces strict owning-company reviewer RLS (zero anon or cross-company
--     access; applicant identity remains hidden behind anonymous_applicant_id).
-- ============================================================================

-- ============================================================================
-- A. public.assignment_evaluations
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.assignment_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES public.assignment_submissions(id) ON DELETE CASCADE,
  overall_score NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (overall_score >= 0 AND overall_score <= 100),
  technical_score NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (technical_score >= 0 AND technical_score <= 100),
  problem_solving_score NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (problem_solving_score >= 0 AND problem_solving_score <= 100),
  completeness_score NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (completeness_score >= 0 AND completeness_score <= 100),
  evaluation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence TEXT NOT NULL DEFAULT 'medium'
    CHECK (confidence IN ('low', 'medium', 'high')),
  evaluation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (evaluation_status IN ('pending', 'processing', 'completed', 'mock_completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignment_evaluations_submission_id
  ON public.assignment_evaluations (submission_id);
CREATE INDEX IF NOT EXISTS idx_assignment_evaluations_status
  ON public.assignment_evaluations (evaluation_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_assignment_evaluations_updated_at'
      AND tgrelid = 'public.assignment_evaluations'::regclass
  ) THEN
    CREATE TRIGGER trg_assignment_evaluations_updated_at
      BEFORE UPDATE ON public.assignment_evaluations
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- B. public.personalized_questions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.personalized_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id UUID NOT NULL REFERENCES public.assignment_evaluations(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL DEFAULT 1
    CHECK (question_order >= 1 AND question_order <= 25),
  category TEXT NOT NULL DEFAULT '',
  question_text TEXT NOT NULL CHECK (char_length(trim(question_text)) > 0),
  competency TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'medium'
    CHECK (difficulty IN ('foundational', 'medium', 'advanced')),
  evidence_reference TEXT NOT NULL DEFAULT '',
  expected_answer_outline TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_personalized_questions_evaluation_id
  ON public.personalized_questions (evaluation_id, question_order);

-- ============================================================================
-- C. public.candidate_question_responses
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.candidate_question_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL UNIQUE REFERENCES public.personalized_questions(id) ON DELETE CASCADE,
  response_text TEXT NOT NULL DEFAULT '',
  reviewer_notes TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'satisfactory', 'partially_satisfactory', 'needs_clarification')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_question_responses_question_id
  ON public.candidate_question_responses (question_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_candidate_question_responses_updated_at'
      AND tgrelid = 'public.candidate_question_responses'::regclass
  ) THEN
    CREATE TRIGGER trg_candidate_question_responses_updated_at
      BEFORE UPDATE ON public.candidate_question_responses
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- D. public.reviewer_evaluations
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reviewer_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id UUID NOT NULL REFERENCES public.assignment_evaluations(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reviewer_score NUMERIC(5, 2) NULL
    CHECK (reviewer_score IS NULL OR (reviewer_score >= 0 AND reviewer_score <= 100)),
  reviewer_notes TEXT NOT NULL DEFAULT '',
  final_review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      final_review_status IN (
        'pending',
        'in_review',
        'verified',
        'needs_clarification',
        'ready_for_shortlist'
      )
    ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_reviewer_eval_unique UNIQUE (evaluation_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_reviewer_evaluations_evaluation_id
  ON public.reviewer_evaluations (evaluation_id);
CREATE INDEX IF NOT EXISTS idx_reviewer_evaluations_reviewer_id
  ON public.reviewer_evaluations (reviewer_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_reviewer_evaluations_updated_at'
      AND tgrelid = 'public.reviewer_evaluations'::regclass
  ) THEN
    CREATE TRIGGER trg_reviewer_evaluations_updated_at
      BEFORE UPDATE ON public.reviewer_evaluations
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- E. Security Helpers & Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.assignment_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personalized_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_question_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviewer_evaluations ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.company_owns_submission(sub_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assignment_submissions s
    JOIN public.applications a ON a.id = s.application_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    JOIN public.companies c ON c.id = hc.company_id
    JOIN public.users u ON u.id = c.user_id
    WHERE s.id = sub_uuid
      AND c.user_id = auth.uid()
      AND u.role = 'company'
  );
$$;

CREATE OR REPLACE FUNCTION public.company_owns_evaluation(eval_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assignment_evaluations ae
    WHERE ae.id = eval_uuid
      AND public.company_owns_submission(ae.submission_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.company_owns_question(q_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.personalized_questions pq
    WHERE pq.id = q_uuid
      AND public.company_owns_evaluation(pq.evaluation_id)
  );
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'assignment_evaluations'
      AND policyname = 'Companies manage own assignment evaluations'
  ) THEN
    CREATE POLICY "Companies manage own assignment evaluations"
      ON public.assignment_evaluations FOR ALL TO authenticated
      USING (public.company_owns_submission(submission_id))
      WITH CHECK (public.company_owns_submission(submission_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'personalized_questions'
      AND policyname = 'Companies manage own personalized questions'
  ) THEN
    CREATE POLICY "Companies manage own personalized questions"
      ON public.personalized_questions FOR ALL TO authenticated
      USING (public.company_owns_evaluation(evaluation_id))
      WITH CHECK (public.company_owns_evaluation(evaluation_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'candidate_question_responses'
      AND policyname = 'Companies manage candidate verification responses'
  ) THEN
    CREATE POLICY "Companies manage candidate verification responses"
      ON public.candidate_question_responses FOR ALL TO authenticated
      USING (public.company_owns_question(question_id))
      WITH CHECK (public.company_owns_question(question_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviewer_evaluations'
      AND policyname = 'Companies manage own reviewer evaluations'
  ) THEN
    CREATE POLICY "Companies manage own reviewer evaluations"
      ON public.reviewer_evaluations FOR ALL TO authenticated
      USING (
        reviewer_id = auth.uid()
        AND public.company_owns_evaluation(evaluation_id)
      )
      WITH CHECK (
        reviewer_id = auth.uid()
        AND public.company_owns_evaluation(evaluation_id)
      );
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignment_evaluations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.personalized_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidate_question_responses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviewer_evaluations TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_owns_submission(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_owns_evaluation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_owns_question(UUID) TO authenticated;

-- Helper RPC returning all strictly anonymous submission + campaign context for AI evaluation
-- Never returns applicant_id, name, email, phone, or college_name.
CREATE OR REPLACE FUNCTION public.get_company_evaluation_context(p_submission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.company_owns_submission(p_submission_id) THEN
    RAISE EXCEPTION 'Unauthorized evaluation context access.';
  END IF;

  SELECT jsonb_build_object(
    'submission', jsonb_build_object(
      'id', s.id,
      'application_id', s.application_id,
      'submission_text', s.submission_text,
      'file_path', s.file_path,
      'file_name', s.file_name,
      'file_size_bytes', s.file_size_bytes,
      'submission_url', s.submission_url,
      'submission_status', s.submission_status,
      'integrity_signals', s.integrity_signals,
      'submitted_at', s.submitted_at
    ),
    'application', jsonb_build_object(
      'application_id', a.id,
      'anonymous_applicant_id', a.anonymous_applicant_id,
      'application_status', a.application_status
    ),
    'campaign', jsonb_build_object(
      'id', hc.id,
      'job_title', hc.job_title,
      'department', hc.department,
      'job_description', hc.job_description,
      'min_qualifying_score', hc.min_qualifying_score,
      'require_technical_questions', hc.require_technical_questions
    ),
    'assignment', jsonb_build_object(
      'assignment_title', COALESCE(ca.assignment_title, ''),
      'instructions', COALESCE(ca.instructions, ''),
      'evaluation_rubric', COALESCE(ca.evaluation_rubric, ''),
      'accepted_formats', COALESCE(ca.accepted_formats, ARRAY[]::TEXT[])
    ),
    'criteria', jsonb_build_object(
      'required_capabilities', COALESCE(cec.required_capabilities, ''),
      'problem_solving_expectations', COALESCE(cec.problem_solving_expectations, ''),
      'project_requirements', COALESCE(cec.project_requirements, ''),
      'evaluation_parameters', COALESCE(cec.evaluation_parameters, '[]'::jsonb)
    ),
    'skills', COALESCE(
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
    )
  )
  INTO v_result
  FROM public.assignment_submissions s
  JOIN public.applications a ON a.id = s.application_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  LEFT JOIN public.campaign_assignments ca ON ca.campaign_id = hc.id
  LEFT JOIN public.campaign_evaluation_criteria cec ON cec.campaign_id = hc.id
  WHERE s.id = p_submission_id;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_company_evaluation_context(UUID) TO authenticated;
