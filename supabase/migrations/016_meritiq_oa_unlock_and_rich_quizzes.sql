-- ============================================================================
-- MeritIQ Migration 016: Controlled OA Unlock + 6-Type Intelligent Quizzes
-- ============================================================================
-- 1. Adds explicit company-controlled OA unlock columns on public.applications
--    so Stage 3 (Coding / OA) does NOT immediately start after Stage 2 Quiz.
--    Candidates see "Your Coding / OA Test will be provided shortly" until
--    the hiring team unlocks Stage 3 for their blind application ID.
-- 2. Extends sanitize_assessment_snapshot and submit_assessment_session to
--    support 6 high-signal rich quiz question types:
--    mcq, multi_select, code_trace, bug_spotter, ordering, tradeoff_matrix
--    and computes a structured extracted_intelligence profile per submission.
-- ============================================================================

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS oa_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS oa_unlocked_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS oa_unlock_note TEXT NOT NULL DEFAULT '';

-- ----------------------------------------------------------------------------
-- 1. Sanitize Snapshot Helper (strips all secret keys across all question types)
-- ----------------------------------------------------------------------------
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
  v_clean_rich JSONB := '[]'::jsonb;
  v_item JSONB;
  v_hidden_count INTEGER;
BEGIN
  IF p_snapshot IS NULL THEN
    RETURN jsonb_build_object(
      'coding_problems', '[]'::jsonb,
      'mcq_questions', '[]'::jsonb,
      'open_questions', '[]'::jsonb,
      'rich_questions', '[]'::jsonb
    );
  END IF;

  IF jsonb_typeof(p_snapshot->'coding_problems') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'coding_problems') LOOP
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
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'mcq_questions') LOOP
      v_clean_mcqs := v_clean_mcqs || jsonb_build_array(
        v_item - 'correct_option_index' - 'explanation'
      );
    END LOOP;
  END IF;

  IF jsonb_typeof(p_snapshot->'open_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'open_questions') LOOP
      v_clean_open := v_clean_open || jsonb_build_array(
        v_item - 'expected_keywords' - 'expected_answer_outline'
      );
    END LOOP;
  END IF;

  IF jsonb_typeof(p_snapshot->'rich_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_snapshot->'rich_questions') LOOP
      v_clean_rich := v_clean_rich || jsonb_build_array(
        v_item
          - 'correct_option_index'
          - 'correct_option_indices'
          - 'correct_order'
          - 'buggy_line'
          - 'expected_output'
          - 'expected_keywords'
          - 'explanation'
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
    'open_questions', v_clean_open,
    'rich_questions', v_clean_rich
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Applicant OA Unlock State Reader
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_applicant_oa_unlock_states(p_application_ids UUID[])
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
      'application_id', a.id,
      'oa_unlocked', COALESCE(a.oa_unlocked, FALSE),
      'oa_unlocked_at', a.oa_unlocked_at,
      'oa_unlock_note', COALESCE(a.oa_unlock_note, '')
    )
  ), '[]'::jsonb) INTO v_result
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  WHERE ap.user_id = v_user_id
    AND (
      p_application_ids IS NULL
      OR array_length(p_application_ids, 1) IS NULL
      OR a.id = ANY(p_application_ids)
    );

  RETURN v_result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Company OA Unlock RPC (blind-safe: operates by application_id, notifies applicant)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.unlock_candidate_oa(
  p_application_id UUID,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_app RECORD;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_user_id IS NULL OR NOT public.company_owns_application_campaign(p_application_id) THEN
    RAISE EXCEPTION 'Only the owning company can unlock the Coding / OA stage.';
  END IF;

  SELECT
    a.id,
    a.campaign_id,
    a.anonymous_applicant_id,
    ap.user_id AS applicant_user_id,
    hc.job_title,
    hc.company_name_snapshot
  INTO v_app
  FROM public.applications a
  JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;

  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  UPDATE public.applications
  SET oa_unlocked = TRUE,
      oa_unlocked_at = COALESCE(oa_unlocked_at, v_now),
      oa_unlock_note = COALESCE(
        NULLIF(trim(p_note), ''),
        oa_unlock_note,
        'Unlocked by hiring team after blind assignment & quiz review.'
      )
  WHERE id = p_application_id;

  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (
    v_app.applicant_user_id,
    v_app.id,
    v_app.campaign_id,
    'status_changed',
    'Coding / OA Test Unlocked',
    format(
      'Your secure Coding / OA Test for %s (%s) is now unlocked and ready to start in Applications.',
      v_app.job_title,
      v_app.company_name_snapshot
    )
  );

  RETURN jsonb_build_object(
    'application_id', v_app.id,
    'anonymous_applicant_id', v_app.anonymous_applicant_id,
    'oa_unlocked', TRUE,
    'oa_unlocked_at', v_now
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Company Blind OA Unlock Queue RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_company_oa_unlock_queue()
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

  SELECT COALESCE(jsonb_agg(row_obj ORDER BY (row_obj->>'applied_at') DESC), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'application_id', a.id,
      'campaign_id', a.campaign_id,
      'job_title', hc.job_title,
      'anonymous_applicant_id', a.anonymous_applicant_id,
      'application_status', a.application_status,
      'applied_at', a.applied_at,
      'assignment_submitted', (sub.submission_status = 'submitted'),
      'post_assignment_quiz_status', s2.status,
      'post_assignment_quiz_score', s2.auto_score,
      'oa_unlocked', COALESCE(a.oa_unlocked, FALSE),
      'oa_unlocked_at', a.oa_unlocked_at,
      'oa_unlock_note', COALESCE(a.oa_unlock_note, ''),
      'coding_oa_status', s3.status,
      'coding_oa_score', s3.auto_score,
      'post_oa_quiz_status', s4.status,
      'post_oa_quiz_score', s4.auto_score
    ) AS row_obj
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    JOIN public.companies c ON c.id = hc.company_id
    LEFT JOIN public.assignment_submissions sub ON sub.application_id = a.id
    LEFT JOIN public.assessment_sessions s2 ON s2.application_id = a.id AND s2.stage = 'post_assignment_quiz'
    LEFT JOIN public.assessment_sessions s3 ON s3.application_id = a.id AND s3.stage = 'coding_oa'
    LEFT JOIN public.assessment_sessions s4 ON s4.application_id = a.id AND s4.stage = 'post_oa_quiz'
    WHERE c.user_id = v_user_id
  ) subq;

  RETURN v_result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Start or Resume Session RPC (enforces controlled oa_unlocked release gate)
-- ----------------------------------------------------------------------------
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

  SELECT
    a.id,
    a.campaign_id,
    a.anonymous_applicant_id,
    COALESCE(a.oa_unlocked, FALSE) AS oa_unlocked,
    a.oa_unlocked_at,
    hc.job_title,
    hc.company_name_snapshot
  INTO v_app
  FROM public.applications a
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE a.id = p_application_id;
  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  SELECT * INTO v_oa FROM public.campaign_oa_configs WHERE campaign_id = v_app.campaign_id;

  SELECT id, submission_status INTO v_sub
  FROM public.assignment_submissions
  WHERE application_id = p_application_id;
  IF v_sub.id IS NULL OR v_sub.submission_status IS DISTINCT FROM 'submitted' THEN
    RAISE EXCEPTION 'Submit your Practical Assignment (Stage 1) first to unlock this assessment.';
  END IF;

  IF p_stage = 'coding_oa' THEN
    IF v_oa.id IS NOT NULL AND NOT v_oa.enabled THEN
      RAISE EXCEPTION 'Coding / OA assessment is not enabled for this campaign.';
    END IF;
    IF COALESCE(v_oa.require_post_assignment_quiz, TRUE) THEN
      SELECT status INTO v_prev_stage
      FROM public.assessment_sessions
      WHERE application_id = p_application_id AND stage = 'post_assignment_quiz';
      IF v_prev_stage.status IS NULL
        OR v_prev_stage.status NOT IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
        RAISE EXCEPTION 'Complete the Post-Assignment Verification Quiz (Stage 2) before starting the Coding / OA Test.';
      END IF;
    END IF;
    -- Controlled release gate: OA does NOT auto-start immediately after Stage 2 quiz
    IF NOT v_app.oa_unlocked THEN
      RAISE EXCEPTION 'Your Coding / OA Test will be provided shortly once unlocked by the hiring team.';
    END IF;
  END IF;

  IF p_stage = 'post_oa_quiz' THEN
    SELECT status INTO v_prev_stage
    FROM public.assessment_sessions
    WHERE application_id = p_application_id AND stage = 'coding_oa';
    IF v_prev_stage.status IS NULL
      OR v_prev_stage.status NOT IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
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

  IF v_existing.id IS NOT NULL
    AND v_existing.status IN ('submitted', 'auto_submitted_timeout', 'flagged_auto_submitted') THEN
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
      'oa_unlocked', v_app.oa_unlocked,
      'oa_unlocked_at', v_app.oa_unlocked_at,
      'policy', v_oa_config_json
    );
  END IF;

  v_nonce := encode(gen_random_bytes(16), 'hex');

  IF v_existing.id IS NOT NULL AND v_existing.status = 'in_progress' THEN
    IF v_existing.expires_at IS NOT NULL AND v_now > v_existing.expires_at THEN
      UPDATE public.assessment_sessions
      SET status = 'auto_submitted_timeout', submitted_at = v_now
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
        'oa_unlocked', v_app.oa_unlocked,
        'oa_unlocked_at', v_app.oa_unlocked_at,
        'policy', v_oa_config_json
      );
    END IF;

    UPDATE public.assessment_sessions SET session_nonce = v_nonce WHERE id = v_existing.id;
    SELECT event_hash INTO v_prev_hash
    FROM public.assessment_proctor_events
    WHERE session_id = v_existing.id
    ORDER BY created_at DESC
    LIMIT 1;

    v_new_hash := encode(
      digest(v_existing.id::text || '|' || COALESCE(v_prev_hash, 'GENESIS') || '|session_resumed|' || v_now::text, 'sha256'),
      'hex'
    );
    INSERT INTO public.assessment_proctor_events (
      session_id, application_id, campaign_id, event_type, severity, details, event_hash
    )
    VALUES (
      v_existing.id, p_application_id, v_app.campaign_id, 'session_resumed', 'info',
      jsonb_build_object('resumed_at', v_now), v_new_hash
    );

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
      'oa_unlocked', v_app.oa_unlocked,
      'oa_unlocked_at', v_app.oa_unlocked_at,
      'policy', v_oa_config_json
    );
  END IF;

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
        'open_questions', '[]'::jsonb,
        'rich_questions', '[]'::jsonb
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
    v_duration, v_now, v_expires, v_snapshot, '{}'::jsonb, 100, 0,
    jsonb_build_object(
      'tab_switches', 0, 'fullscreen_exits', 0, 'blur_events', 0,
      'copy_paste_blocks', 0, 'devtools_attempts', 0, 'webcam_anomalies', 0,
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

  v_new_hash := encode(
    digest(v_session_id::text || '|GENESIS|session_started|' || v_now::text, 'sha256'),
    'hex'
  );
  INSERT INTO public.assessment_proctor_events (
    session_id, application_id, campaign_id, event_type, severity, details, event_hash
  )
  VALUES (
    v_session_id, p_application_id, v_app.campaign_id, 'session_started', 'info',
    jsonb_build_object('stage', p_stage, 'duration_minutes', v_duration), v_new_hash
  );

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
      'tab_switches', 0, 'fullscreen_exits', 0, 'blur_events', 0,
      'copy_paste_blocks', 0, 'devtools_attempts', 0, 'webcam_anomalies', 0,
      'concurrent_tab_flags', 0
    ),
    'candidate_answers', '{}'::jsonb,
    'questions', public.sanitize_assessment_snapshot(v_snapshot),
    'anonymous_applicant_id', v_app.anonymous_applicant_id,
    'job_title', v_app.job_title,
    'company_name', v_app.company_name_snapshot,
    'oa_unlocked', v_app.oa_unlocked,
    'oa_unlocked_at', v_app.oa_unlocked_at,
    'policy', v_oa_config_json
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Submit Session RPC (grades all 6 rich question types & extracts intelligence)
-- ----------------------------------------------------------------------------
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
  v_q_type TEXT;
  v_q_pts NUMERIC;
  v_q_dim TEXT;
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
  v_rich_points NUMERIC := 0;
  v_rich_earned NUMERIC := 0;
  v_rich_total_count INTEGER := 0;
  v_rich_ans JSONB;
  v_rich_ratio NUMERIC;
  v_dim_map JSONB := '{}'::jsonb;
  v_dim_earned NUMERIC;
  v_dim_possible NUMERIC;
  v_claims JSONB := '[]'::jsonb;
  v_strengths JSONB := '[]'::jsonb;
  v_probes JSONB := '[]'::jsonb;
  v_dim_key TEXT;
  v_dim_obj JSONB;
  v_dim_pct NUMERIC;
  v_idx_val INTEGER;
  v_hits INTEGER;
  v_misses INTEGER;
  v_expected_len INTEGER;
  v_order_matches INTEGER;
  v_i INTEGER;
  v_combined_matrix TEXT;
  v_mcq_score NUMERIC := NULL;
  v_coding_score NUMERIC := NULL;
  v_open_score NUMERIC := NULL;
  v_rich_score NUMERIC := NULL;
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
    WHEN p_submission_reason = 'timeout'
      OR (v_session.expires_at IS NOT NULL AND v_now > v_session.expires_at + interval '20 seconds')
      THEN 'auto_submitted_timeout'
    ELSE 'submitted'
  END;

  v_snap := COALESCE(v_session.questions_snapshot, '{}'::jsonb);

  -- 1. Grade standard OA MCQs
  IF jsonb_typeof(v_snap->'mcq_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'mcq_questions') LOOP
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

  -- 2. Grade Coding Problems
  IF jsonb_typeof(v_snap->'coding_problems') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'coding_problems') LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_code_total_count := v_code_total_count + 1;
      v_code_points := v_code_points + GREATEST(10, COALESCE((v_item->>'max_points')::numeric, 50));
      v_prob_code := trim(COALESCE(p_candidate_answers->'code'->v_q_id->>'source', ''));
      v_starter_code := trim(COALESCE(
        v_item->'starter_code'->>(COALESCE(p_candidate_answers->'code'->v_q_id->>'language', 'javascript')),
        ''
      ));
      v_prob_eval := p_code_eval_results->v_q_id;
      IF char_length(v_prob_code) > 10 AND v_prob_code IS DISTINCT FROM v_starter_code THEN
        IF v_prob_eval IS NOT NULL AND COALESCE((v_prob_eval->>'total')::numeric, 0) > 0 THEN
          v_prob_ratio := GREATEST(0, LEAST(1, COALESCE((v_prob_eval->>'passed')::numeric, 0) / (v_prob_eval->>'total')::numeric));
        ELSE
          v_prob_ratio := CASE WHEN char_length(v_prob_code) >= 80 THEN 0.55 ELSE 0.25 END;
        END IF;
        v_code_earned := v_code_earned + (GREATEST(10, COALESCE((v_item->>'max_points')::numeric, 50)) * v_prob_ratio);
      END IF;
    END LOOP;
    IF v_code_points > 0 THEN
      v_coding_score := ROUND((v_code_earned / v_code_points) * 100.0, 1);
    END IF;
  END IF;

  -- 3. Grade legacy open questions
  IF jsonb_typeof(v_snap->'open_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'open_questions') LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_open_total_count := v_open_total_count + 1;
      v_open_points := v_open_points + GREATEST(5, COALESCE((v_item->>'points')::numeric, 20));
      v_open_text := lower(trim(COALESCE(p_candidate_answers->'open'->>v_q_id, '')));
      IF char_length(v_open_text) >= 25 THEN
        v_kw_total := 0;
        v_kw_hit := 0;
        IF jsonb_typeof(v_item->'expected_keywords') = 'array' THEN
          FOR v_kw IN SELECT jsonb_array_elements_text(v_item->'expected_keywords') LOOP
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

  -- 4. Grade Rich 6-Type Intelligent Verification Quiz & Extract Intelligence Signals
  IF jsonb_typeof(v_snap->'rich_questions') = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_snap->'rich_questions') LOOP
      v_q_id := COALESCE(v_item->>'id', '');
      v_q_type := COALESCE(v_item->>'type', 'mcq');
      v_q_pts := GREATEST(5, COALESCE((v_item->>'points')::numeric, 15));
      v_q_dim := COALESCE(NULLIF(v_item->>'signal_dimension', ''), 'architecture');
      v_rich_total_count := v_rich_total_count + 1;
      v_rich_points := v_rich_points + v_q_pts;
      v_rich_ans := COALESCE(p_candidate_answers->'rich'->v_q_id, '{}'::jsonb);
      v_rich_ratio := 0;

      IF v_q_type = 'mcq' THEN
        IF COALESCE(v_rich_ans->>'selected_index', '') <> ''
          AND (v_rich_ans->>'selected_index') = COALESCE(v_item->>'correct_option_index', '') THEN
          v_rich_ratio := 1.0;
        END IF;

      ELSIF v_q_type = 'multi_select' THEN
        v_hits := 0;
        v_misses := 0;
        v_expected_len := CASE
          WHEN jsonb_typeof(v_item->'correct_option_indices') = 'array'
          THEN jsonb_array_length(v_item->'correct_option_indices')
          ELSE 1
        END;
        IF jsonb_typeof(v_rich_ans->'selected_indices') = 'array' THEN
          FOR v_idx_val IN SELECT (val)::int FROM jsonb_array_elements_text(v_rich_ans->'selected_indices') AS val LOOP
            IF EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(v_item->'correct_option_indices') AS c
              WHERE c::int = v_idx_val
            ) THEN
              v_hits := v_hits + 1;
            ELSE
              v_misses := v_misses + 1;
            END IF;
          END LOOP;
        END IF;
        v_rich_ratio := GREATEST(0, LEAST(1.0, (v_hits::numeric - (v_misses::numeric * 0.5)) / GREATEST(1, v_expected_len)::numeric));

      ELSIF v_q_type = 'code_trace' THEN
        IF lower(regexp_replace(COALESCE(v_rich_ans->>'trace_output', ''), '\s+', '', 'g'))
           = lower(regexp_replace(COALESCE(v_item->>'expected_output', ''), '\s+', '', 'g'))
           AND COALESCE(v_item->>'expected_output', '') <> '' THEN
          v_rich_ratio := 1.0;
        END IF;

      ELSIF v_q_type = 'bug_spotter' THEN
        IF COALESCE(v_rich_ans->>'selected_line', '') <> ''
          AND (v_rich_ans->>'selected_line')::int = COALESCE((v_item->>'buggy_line')::int, -1) THEN
          v_rich_ratio := 0.70;
          v_open_text := lower(trim(COALESCE(v_rich_ans->>'fix_explanation', '')));
          IF char_length(v_open_text) >= 15 THEN
            v_rich_ratio := 1.0;
            v_claims := v_claims || jsonb_build_array(jsonb_build_object(
              'topic', COALESCE(v_item->>'topic', 'Debugging'),
              'type', 'bug_spotter',
              'summary', 'Spotted Line ' || (v_rich_ans->>'selected_line') || ': ' || left(COALESCE(v_rich_ans->>'fix_explanation', ''), 160)
            ));
          END IF;
        END IF;

      ELSIF v_q_type = 'ordering' THEN
        v_expected_len := CASE
          WHEN jsonb_typeof(v_item->'correct_order') = 'array'
          THEN jsonb_array_length(v_item->'correct_order')
          ELSE 0
        END;
        v_order_matches := 0;
        IF v_expected_len > 0 AND jsonb_typeof(v_rich_ans->'ordered_steps') = 'array' THEN
          FOR v_i IN 0..(v_expected_len - 1) LOOP
            IF COALESCE(v_rich_ans->'ordered_steps'->>v_i, '') = COALESCE(v_item->'correct_order'->>v_i, '') THEN
              v_order_matches := v_order_matches + 1;
            END IF;
          END LOOP;
          v_rich_ratio := v_order_matches::numeric / v_expected_len::numeric;
        END IF;

      ELSIF v_q_type = 'tradeoff_matrix' THEN
        SELECT string_agg(val, ' ') INTO v_combined_matrix
        FROM jsonb_each_text(COALESCE(v_rich_ans->'matrix_values', '{}'::jsonb)) AS t(k, val);
        v_open_text := lower(trim(COALESCE(v_combined_matrix, '')));
        IF char_length(v_open_text) >= 35 THEN
          v_kw_total := 0;
          v_kw_hit := 0;
          IF jsonb_typeof(v_item->'expected_keywords') = 'array' THEN
            FOR v_kw IN SELECT jsonb_array_elements_text(v_item->'expected_keywords') LOOP
              v_kw_total := v_kw_total + 1;
              IF position(lower(v_kw) IN v_open_text) > 0 THEN
                v_kw_hit := v_kw_hit + 1;
              END IF;
            END LOOP;
          END IF;
          IF v_kw_total > 0 THEN
            v_rich_ratio := LEAST(1.0, 0.45 + (0.55 * LEAST(1.0, v_kw_hit::numeric / GREATEST(1, LEAST(3, v_kw_total))::numeric)));
          ELSE
            v_rich_ratio := CASE WHEN char_length(v_open_text) >= 110 THEN 0.90 ELSE 0.70 END;
          END IF;
          v_claims := v_claims || jsonb_build_array(jsonb_build_object(
            'topic', COALESCE(v_item->>'topic', 'Trade-Offs'),
            'type', 'tradeoff_matrix',
            'summary', left(COALESCE(v_combined_matrix, ''), 220)
          ));
        END IF;
      END IF;

      v_rich_earned := v_rich_earned + (v_q_pts * v_rich_ratio);
      v_dim_earned := COALESCE((v_dim_map->v_q_dim->>'earned')::numeric, 0) + (v_q_pts * v_rich_ratio);
      v_dim_possible := COALESCE((v_dim_map->v_q_dim->>'possible')::numeric, 0) + v_q_pts;
      v_dim_map := jsonb_set(
        v_dim_map,
        ARRAY[v_q_dim],
        jsonb_build_object(
          'earned', ROUND(v_dim_earned, 1),
          'possible', ROUND(v_dim_possible, 1),
          'pct', ROUND((v_dim_earned / GREATEST(1, v_dim_possible)) * 100.0, 1)
        )
      );
    END LOOP;

    IF v_rich_points > 0 THEN
      v_rich_score := ROUND((v_rich_earned / v_rich_points) * 100.0, 1);
    END IF;

    FOR v_dim_key, v_dim_obj IN SELECT * FROM jsonb_each(v_dim_map) LOOP
      v_dim_pct := COALESCE((v_dim_obj->>'pct')::numeric, 0);
      IF v_dim_pct >= 75 THEN
        v_strengths := v_strengths || to_jsonb(initcap(v_dim_key) || ' (' || v_dim_pct || '%)');
      ELSIF v_dim_pct < 60 THEN
        v_probes := v_probes || to_jsonb('Probe ' || initcap(v_dim_key) || ' in interview (' || v_dim_pct || '%)');
      END IF;
    END LOOP;
  END IF;

  v_total_earned := v_mcq_earned + v_code_earned + v_open_earned + v_rich_earned;
  v_total_possible := v_mcq_points + v_code_points + v_open_points + v_rich_points;
  v_auto_score := CASE WHEN v_total_possible > 0 THEN ROUND((v_total_earned / v_total_possible) * 100.0, 1) ELSE 0 END;

  v_breakdown := jsonb_build_object(
    'mcq_correct', v_mcq_correct_count,
    'mcq_total', v_mcq_total_count,
    'mcq_score', v_mcq_score,
    'coding_problems_total', v_code_total_count,
    'coding_score', v_coding_score,
    'open_questions_total', v_open_total_count,
    'open_score', v_open_score,
    'rich_questions_total', v_rich_total_count,
    'rich_score', v_rich_score,
    'extracted_intelligence', jsonb_build_object(
      'overall_signal_score', COALESCE(v_rich_score, v_auto_score),
      'dimensions', v_dim_map,
      'strengths', v_strengths,
      'probe_areas', v_probes,
      'extracted_claims', v_claims
    ),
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
  ORDER BY created_at DESC
  LIMIT 1;

  v_new_hash := encode(
    digest(v_session.id::text || '|' || COALESCE(v_prev_hash, 'GENESIS') || '|' || v_final_status || '|' || v_now::text, 'sha256'),
    'hex'
  );
  INSERT INTO public.assessment_proctor_events (
    session_id, application_id, campaign_id, event_type, severity, details, event_hash
  )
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
    CASE WHEN v_session.stage = 'post_assignment_quiz'
      THEN format(
        'Your %s for %s was locked (Score: %s%%). Your Coding / OA Test will be provided shortly once unlocked by the hiring team.',
        v_stage_label,
        COALESCE(v_campaign_title, 'Hiring Campaign'),
        v_auto_score
      )
      ELSE format(
        'Your %s for %s was locked (Score: %s%%, Trust Score: %s%%).',
        v_stage_label,
        COALESCE(v_campaign_title, 'Hiring Campaign'),
        v_auto_score,
        v_session.proctor_trust_score
      )
    END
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

-- Tighten function execution privileges
REVOKE ALL ON FUNCTION public.get_applicant_oa_unlock_states(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_applicant_oa_unlock_states(UUID[]) TO authenticated;

REVOKE ALL ON FUNCTION public.unlock_candidate_oa(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unlock_candidate_oa(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_company_oa_unlock_queue() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_company_oa_unlock_queue() TO authenticated;

REVOKE ALL ON FUNCTION public.start_or_resume_assessment_session(UUID, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_or_resume_assessment_session(UUID, TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_assessment_session(UUID, TEXT, JSONB, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_assessment_session(UUID, TEXT, JSONB, TEXT, JSONB) TO authenticated;
