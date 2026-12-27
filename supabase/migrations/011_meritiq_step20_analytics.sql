-- ============================================================================
-- MeritIQ — Step 20: Company Recruitment Analytics & Insights (Blind & Scoped)
-- File: supabase/migrations/011_meritiq_step20_analytics.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Adds helpful read indexes on applications & hiring_campaigns.
--   * Creates SECURITY DEFINER RPC: public.get_company_analytics_snapshot()
--   * Enforces strict company ownership (only campaigns owned by caller's company).
--   * Never returns applicant PII, applicant_id, or anonymous_applicant_id in
--     aggregate analytics payloads.
--   * Counts distinct application_id values across funnel stages to prevent
--     double-counting.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_applications_campaign_applied_at
  ON public.applications (campaign_id, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_hiring_campaigns_company_created_at
  ON public.hiring_campaigns (company_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.get_company_analytics_snapshot(
  p_campaign_id UUID DEFAULT NULL,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_company RECORD;
  v_campaign_name TEXT := 'All Campaigns';
  v_campaigns JSONB := '[]'::jsonb;
  v_campaign_perf JSONB := '[]'::jsonb;
  v_over_time JSONB := '[]'::jsonb;
  v_score_dist JSONB := '[]'::jsonb;
  v_top_skills JSONB := '[]'::jsonb;
  v_skill_gaps JSONB := '[]'::jsonb;
  v_total_campaigns INTEGER := 0;
  v_active_campaigns INTEGER := 0;
  v_closed_campaigns INTEGER := 0;
  v_draft_campaigns INTEGER := 0;
  v_apps_received INTEGER := 0;
  v_assignments_submitted INTEGER := 0;
  v_under_evaluation INTEGER := 0;
  v_shortlisted INTEGER := 0;
  v_interviews_completed INTEGER := 0;
  v_selected INTEGER := 0;
  v_waitlisted INTEGER := 0;
  v_not_selected INTEGER := 0;
  v_pending_decision INTEGER := 0;
  v_offers_drafted INTEGER := 0;
  v_offers_sent INTEGER := 0;
  v_offers_accepted INTEGER := 0;
  v_offers_declined INTEGER := 0;
  v_offers_expired INTEGER := 0;
  v_eval_count INTEGER := 0;
  v_mock_eval_count INTEGER := 0;
  v_live_eval_count INTEGER := 0;
  v_avg_overall NUMERIC(5, 2) := NULL;
  v_avg_technical NUMERIC(5, 2) := NULL;
  v_avg_problem NUMERIC(5, 2) := NULL;
  v_avg_completeness NUMERIC(5, 2) := NULL;
  v_fb_count INTEGER := 0;
  v_fb_tech NUMERIC(4, 2) := NULL;
  v_fb_prob NUMERIC(4, 2) := NULL;
  v_fb_role NUMERIC(4, 2) := NULL;
  v_fb_comm NUMERIC(4, 2) := NULL;
  v_fb_overall NUMERIC(4, 2) := NULL;
  v_rec_strong INTEGER := 0;
  v_rec_select INTEGER := 0;
  v_rec_hold INTEGER := 0;
  v_rec_not INTEGER := 0;
  v_funnel JSONB := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT id, company_name
  INTO v_company
  FROM public.companies
  WHERE user_id = v_user_id
  LIMIT 1;

  IF v_company.id IS NULL THEN
    RAISE EXCEPTION 'Company account required to view recruitment analytics.';
  END IF;

  IF p_campaign_id IS NOT NULL THEN
    IF NOT public.owns_campaign(p_campaign_id) THEN
      RAISE EXCEPTION 'Not authorized to view analytics for this campaign.';
    END IF;

    SELECT job_title
    INTO v_campaign_name
    FROM public.hiring_campaigns
    WHERE id = p_campaign_id;

    v_campaign_name := COALESCE(v_campaign_name, 'Selected Campaign');
  END IF;

  -- Full campaign selector list belonging exclusively to this company
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', hc.id,
        'job_title', hc.job_title,
        'department', hc.department,
        'status', hc.status,
        'created_at', hc.created_at,
        'published_at', hc.published_at,
        'closed_at', hc.closed_at
      )
      ORDER BY hc.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_campaigns
  FROM public.hiring_campaigns hc
  WHERE hc.company_id = v_company.id;

  -- Campaign counts for active filter scope
  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE hc.status = 'published')::int,
    COUNT(*) FILTER (WHERE hc.status = 'closed')::int,
    COUNT(*) FILTER (WHERE hc.status = 'draft')::int
  INTO
    v_total_campaigns,
    v_active_campaigns,
    v_closed_campaigns,
    v_draft_campaigns
  FROM public.hiring_campaigns hc
  WHERE hc.company_id = v_company.id
    AND (p_campaign_id IS NULL OR hc.id = p_campaign_id);

  -- Deduplicated per-application stage matrix (prevents double-counting across stages)
  WITH scoped_apps AS (
    SELECT
      a.id AS application_id,
      a.campaign_id,
      a.application_status,
      a.applied_at,
      (s.submission_status = 'submitted') AS is_submitted,
      (
        ae.id IS NOT NULL
        OR a.application_status IN (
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
      ) AS is_under_eval,
      (
        sr.shortlist_status = 'locked'
        OR a.application_status IN (
          'Shortlisted',
          'Interview Scheduled',
          'Interview Completed',
          'Selected',
          'Waitlisted'
        )
      ) AS is_shortlisted,
      (
        ir.interview_status = 'completed'
        OR a.application_status = 'Interview Completed'
        OR EXISTS (
          SELECT 1
          FROM public.interview_feedback ifb
          WHERE ifb.application_id = a.id
        )
      ) AS is_interview_completed,
      (
        hd.decision_status = 'Selected'
        OR a.application_status = 'Selected'
      ) AS is_selected,
      (
        hd.decision_status = 'Waitlisted'
        OR a.application_status = 'Waitlisted'
      ) AS is_waitlisted,
      (
        hd.decision_status = 'Not Selected'
        OR a.application_status = 'Not Selected'
      ) AS is_not_selected
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
    LEFT JOIN public.assignment_evaluations ae ON ae.submission_id = s.id
    LEFT JOIN public.shortlist_records sr ON sr.application_id = a.id
    LEFT JOIN public.interview_records ir ON ir.application_id = a.id
    LEFT JOIN public.hiring_decisions hd ON hd.application_id = a.id
    WHERE hc.company_id = v_company.id
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
  )
  SELECT
    COUNT(DISTINCT application_id)::int,
    COUNT(DISTINCT application_id) FILTER (
      WHERE is_submitted OR is_shortlisted OR is_interview_completed OR is_selected
    )::int,
    COUNT(DISTINCT application_id) FILTER (
      WHERE is_under_eval OR is_shortlisted OR is_interview_completed OR is_selected
    )::int,
    COUNT(DISTINCT application_id) FILTER (
      WHERE is_shortlisted OR is_interview_completed OR is_selected
    )::int,
    COUNT(DISTINCT application_id) FILTER (
      WHERE is_interview_completed OR is_selected
    )::int,
    COUNT(DISTINCT application_id) FILTER (WHERE is_selected)::int,
    COUNT(DISTINCT application_id) FILTER (WHERE is_waitlisted)::int,
    COUNT(DISTINCT application_id) FILTER (WHERE is_not_selected)::int
  INTO
    v_apps_received,
    v_assignments_submitted,
    v_under_evaluation,
    v_shortlisted,
    v_interviews_completed,
    v_selected,
    v_waitlisted,
    v_not_selected
  FROM scoped_apps;

  v_pending_decision := GREATEST(v_shortlisted - (v_selected + v_waitlisted), 0);

  -- Offer breakdown (scoped strictly to company & optional campaign/date filters)
  SELECT
    COUNT(*) FILTER (WHERE o.offer_status = 'Offer Drafted')::int,
    COUNT(*) FILTER (WHERE o.offer_status = 'Offer Sent')::int,
    COUNT(*) FILTER (WHERE o.offer_status = 'Accepted')::int,
    COUNT(*) FILTER (WHERE o.offer_status = 'Declined')::int,
    COUNT(*) FILTER (WHERE o.offer_status = 'Expired')::int
  INTO
    v_offers_drafted,
    v_offers_sent,
    v_offers_accepted,
    v_offers_declined,
    v_offers_expired
  FROM public.offer_records o
  JOIN public.hiring_campaigns hc ON hc.id = o.campaign_id
  JOIN public.applications a ON a.id = o.application_id
  WHERE hc.company_id = v_company.id
    AND (p_campaign_id IS NULL OR o.campaign_id = p_campaign_id)
    AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
    AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date);

  -- Monotonic 6-stage recruitment funnel JSON
  v_funnel := jsonb_build_array(
    jsonb_build_object(
      'stage', 'Applications Received',
      'count', v_apps_received,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN 100.0 ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_apps_received > 0 THEN 100.0 ELSE 0.0 END
    ),
    jsonb_build_object(
      'stage', 'Assignments Submitted',
      'count', v_assignments_submitted,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_assignments_submitted::numeric / v_apps_received) * 100, 1) ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_assignments_submitted::numeric / v_apps_received) * 100, 1) ELSE 0.0 END
    ),
    jsonb_build_object(
      'stage', 'Under Evaluation',
      'count', v_under_evaluation,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_under_evaluation::numeric / v_apps_received) * 100, 1) ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_assignments_submitted > 0 THEN ROUND((v_under_evaluation::numeric / v_assignments_submitted) * 100, 1) ELSE 0.0 END
    ),
    jsonb_build_object(
      'stage', 'Candidates Shortlisted',
      'count', v_shortlisted,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_shortlisted::numeric / v_apps_received) * 100, 1) ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_under_evaluation > 0 THEN ROUND((v_shortlisted::numeric / v_under_evaluation) * 100, 1) ELSE 0.0 END
    ),
    jsonb_build_object(
      'stage', 'Interviews Completed',
      'count', v_interviews_completed,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_interviews_completed::numeric / v_apps_received) * 100, 1) ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_shortlisted > 0 THEN ROUND((v_interviews_completed::numeric / v_shortlisted) * 100, 1) ELSE 0.0 END
    ),
    jsonb_build_object(
      'stage', 'Selected Candidates',
      'count', v_selected,
      'conversion_from_start_pct', CASE WHEN v_apps_received > 0 THEN ROUND((v_selected::numeric / v_apps_received) * 100, 1) ELSE 0.0 END,
      'conversion_from_prev_pct', CASE WHEN v_interviews_completed > 0 THEN ROUND((v_selected::numeric / v_interviews_completed) * 100, 1) ELSE 0.0 END
    )
  );

  -- Per-campaign performance metrics (strictly owned by this company)
  WITH per_app AS (
    SELECT
      a.id AS application_id,
      a.campaign_id,
      (s.submission_status = 'submitted') AS is_submitted,
      ae.overall_score,
      ae.evaluation_status,
      (
        sr.shortlist_status = 'locked'
        OR a.application_status IN (
          'Shortlisted',
          'Interview Scheduled',
          'Interview Completed',
          'Selected',
          'Waitlisted'
        )
      ) AS is_shortlisted,
      (
        ir.id IS NOT NULL AND ir.interview_status <> 'cancelled'
      ) AS has_active_interview,
      (
        ir.interview_status = 'completed'
        OR a.application_status = 'Interview Completed'
        OR EXISTS (SELECT 1 FROM public.interview_feedback ifb WHERE ifb.application_id = a.id)
      ) AS is_interview_completed,
      (
        hd.decision_status = 'Selected' OR a.application_status = 'Selected'
      ) AS is_selected
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
    LEFT JOIN public.assignment_evaluations ae ON ae.submission_id = s.id
    LEFT JOIN public.shortlist_records sr ON sr.application_id = a.id
    LEFT JOIN public.interview_records ir ON ir.application_id = a.id
    LEFT JOIN public.hiring_decisions hd ON hd.application_id = a.id
    WHERE hc.company_id = v_company.id
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
  ),
  agg AS (
    SELECT
      hc.id AS campaign_id,
      hc.job_title,
      hc.department,
      hc.status,
      hc.created_at,
      hc.published_at,
      hc.closed_at,
      COUNT(pa.application_id)::int AS applicants_count,
      COUNT(pa.application_id) FILTER (WHERE pa.is_submitted)::int AS submitted_count,
      ROUND(
        AVG(pa.overall_score) FILTER (WHERE pa.evaluation_status IN ('completed', 'mock_completed')),
        1
      ) AS average_assignment_score,
      COUNT(pa.overall_score) FILTER (WHERE pa.evaluation_status IN ('completed', 'mock_completed'))::int AS evaluated_count,
      COUNT(pa.application_id) FILTER (WHERE pa.is_shortlisted)::int AS shortlisted_count,
      COUNT(pa.application_id) FILTER (WHERE pa.has_active_interview)::int AS interview_total_count,
      COUNT(pa.application_id) FILTER (WHERE pa.is_interview_completed)::int AS interview_completed_count,
      COUNT(pa.application_id) FILTER (WHERE pa.is_selected)::int AS selected_count,
      ROUND(
        EXTRACT(
          EPOCH FROM (
            COALESCE(hc.closed_at, NOW()) - COALESCE(hc.published_at, hc.created_at)
          )
        ) / 86400.0,
        1
      ) AS recruitment_days
    FROM public.hiring_campaigns hc
    LEFT JOIN per_app pa ON pa.campaign_id = hc.id
    WHERE hc.company_id = v_company.id
      AND (p_campaign_id IS NULL OR hc.id = p_campaign_id)
    GROUP BY hc.id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'campaign_id', agg.campaign_id,
        'job_title', agg.job_title,
        'department', agg.department,
        'status', agg.status,
        'created_at', agg.created_at,
        'published_at', agg.published_at,
        'closed_at', agg.closed_at,
        'applicants_count', agg.applicants_count,
        'submitted_count', agg.submitted_count,
        'application_completion_rate', CASE WHEN agg.applicants_count > 0 THEN ROUND((agg.submitted_count::numeric / agg.applicants_count) * 100, 1) ELSE 0.0 END,
        'assignment_submission_rate', CASE WHEN agg.applicants_count > 0 THEN ROUND((agg.submitted_count::numeric / agg.applicants_count) * 100, 1) ELSE 0.0 END,
        'average_assignment_score', agg.average_assignment_score,
        'evaluated_count', agg.evaluated_count,
        'shortlisted_count', agg.shortlisted_count,
        'shortlisting_rate', CASE WHEN agg.applicants_count > 0 THEN ROUND((agg.shortlisted_count::numeric / agg.applicants_count) * 100, 1) ELSE 0.0 END,
        'interview_total_count', agg.interview_total_count,
        'interview_completed_count', agg.interview_completed_count,
        'interview_completion_rate', CASE WHEN agg.interview_total_count > 0 THEN ROUND((agg.interview_completed_count::numeric / agg.interview_total_count) * 100, 1) ELSE NULL END,
        'selected_count', agg.selected_count,
        'final_selection_rate', CASE WHEN agg.applicants_count > 0 THEN ROUND((agg.selected_count::numeric / agg.applicants_count) * 100, 1) ELSE 0.0 END,
        'recruitment_days', GREATEST(COALESCE(agg.recruitment_days, 0), 0),
        'recruitment_time_label', CASE
          WHEN agg.status = 'closed' THEN format('Closed in %s days', GREATEST(COALESCE(agg.recruitment_days, 0), 0))
          WHEN agg.status = 'published' THEN format('Active %s days', GREATEST(COALESCE(agg.recruitment_days, 0), 0))
          ELSE 'Draft (not published)'
        END
      )
      ORDER BY agg.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_campaign_perf
  FROM agg;

  -- Applications over time (daily buckets, zero PII)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', daily.day_str,
        'count', daily.app_count,
        'submitted_count', daily.sub_count
      )
      ORDER BY daily.day_str ASC
    ),
    '[]'::jsonb
  )
  INTO v_over_time
  FROM (
    SELECT
      to_char(a.applied_at::date, 'YYYY-MM-DD') AS day_str,
      COUNT(DISTINCT a.id)::int AS app_count,
      COUNT(DISTINCT a.id) FILTER (WHERE s.submission_status = 'submitted')::int AS sub_count
    FROM public.applications a
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    LEFT JOIN public.assignment_submissions s ON s.application_id = a.id
    WHERE hc.company_id = v_company.id
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
    GROUP BY a.applied_at::date
  ) daily;

  -- Candidate Evaluation Aggregates & Mode counts
  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE ae.evaluation_status = 'mock_completed' OR ae.evaluation_report->>'evaluation_mode' = 'mock_demo')::int,
    COUNT(*) FILTER (WHERE ae.evaluation_status = 'completed' AND COALESCE(ae.evaluation_report->>'evaluation_mode', '') <> 'mock_demo')::int,
    ROUND(AVG(ae.overall_score), 1),
    ROUND(AVG(ae.technical_score), 1),
    ROUND(AVG(ae.problem_solving_score), 1),
    ROUND(AVG(ae.completeness_score), 1)
  INTO
    v_eval_count,
    v_mock_eval_count,
    v_live_eval_count,
    v_avg_overall,
    v_avg_technical,
    v_avg_problem,
    v_avg_completeness
  FROM public.assignment_evaluations ae
  JOIN public.assignment_submissions s ON s.id = ae.submission_id
  JOIN public.applications a ON a.id = s.application_id
  JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
  WHERE hc.company_id = v_company.id
    AND ae.evaluation_status IN ('completed', 'mock_completed')
    AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
    AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
    AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date);

  -- 5-band evaluation score distribution (always emits all 5 ordered bands)
  WITH scoped_scores AS (
    SELECT ae.overall_score
    FROM public.assignment_evaluations ae
    JOIN public.assignment_submissions s ON s.id = ae.submission_id
    JOIN public.applications a ON a.id = s.application_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    WHERE hc.company_id = v_company.id
      AND ae.evaluation_status IN ('completed', 'mock_completed')
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
  ),
  bands AS (
    SELECT * FROM (VALUES
      (1, '0-39', 0, 39.999),
      (2, '40-59', 40, 59.999),
      (3, '60-74', 60, 74.999),
      (4, '75-89', 75, 89.999),
      (5, '90-100', 90, 100.001)
    ) AS b(ord, label, min_v, max_v)
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'band', b.label,
        'count', (SELECT COUNT(*)::int FROM scoped_scores ss WHERE ss.overall_score >= b.min_v AND ss.overall_score < b.max_v)
      )
      ORDER BY b.ord
    ),
    '[]'::jsonb
  )
  INTO v_score_dist
  FROM bands b;

  -- Most commonly demonstrated skills (from evaluation matched_skills evidence)
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('skill', s.skill_name, 'count', s.cnt) ORDER BY s.cnt DESC, s.skill_name ASC),
    '[]'::jsonb
  )
  INTO v_top_skills
  FROM (
    SELECT
      trim(elem) AS skill_name,
      COUNT(*)::int AS cnt
    FROM public.assignment_evaluations ae
    JOIN public.assignment_submissions sub ON sub.id = ae.submission_id
    JOIN public.applications a ON a.id = sub.application_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE
        WHEN jsonb_typeof(ae.evaluation_report->'matched_skills') = 'array'
          THEN ae.evaluation_report->'matched_skills'
        ELSE '[]'::jsonb
      END
    ) AS elem
    WHERE hc.company_id = v_company.id
      AND ae.evaluation_status IN ('completed', 'mock_completed')
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
      AND char_length(trim(elem)) > 0
    GROUP BY trim(elem)
    ORDER BY cnt DESC, trim(elem) ASC
    LIMIT 10
  ) s;

  -- Observed skill gaps across applicants (from evaluation missing_skills evidence)
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('skill', g.skill_name, 'count', g.cnt) ORDER BY g.cnt DESC, g.skill_name ASC),
    '[]'::jsonb
  )
  INTO v_skill_gaps
  FROM (
    SELECT
      trim(elem) AS skill_name,
      COUNT(*)::int AS cnt
    FROM public.assignment_evaluations ae
    JOIN public.assignment_submissions sub ON sub.id = ae.submission_id
    JOIN public.applications a ON a.id = sub.application_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE
        WHEN jsonb_typeof(ae.evaluation_report->'missing_skills') = 'array'
          THEN ae.evaluation_report->'missing_skills'
        ELSE '[]'::jsonb
      END
    ) AS elem
    WHERE hc.company_id = v_company.id
      AND ae.evaluation_status IN ('completed', 'mock_completed')
      AND (p_campaign_id IS NULL OR a.campaign_id = p_campaign_id)
      AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
      AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date)
      AND char_length(trim(elem)) > 0
    GROUP BY trim(elem)
    ORDER BY cnt DESC, trim(elem) ASC
    LIMIT 10
  ) g;

  -- Interview feedback rubric trends
  SELECT
    COUNT(*)::int,
    ROUND(AVG(ifb.technical_knowledge), 2),
    ROUND(AVG(ifb.problem_solving), 2),
    ROUND(AVG(ifb.role_specific_skills), 2),
    ROUND(AVG(ifb.job_relevant_communication), 2),
    ROUND(AVG(ifb.overall_assessment), 2),
    COUNT(*) FILTER (WHERE ifb.recommendation = 'strong_select')::int,
    COUNT(*) FILTER (WHERE ifb.recommendation = 'select')::int,
    COUNT(*) FILTER (WHERE ifb.recommendation = 'hold')::int,
    COUNT(*) FILTER (WHERE ifb.recommendation = 'not_selected')::int
  INTO
    v_fb_count,
    v_fb_tech,
    v_fb_prob,
    v_fb_role,
    v_fb_comm,
    v_fb_overall,
    v_rec_strong,
    v_rec_select,
    v_rec_hold,
    v_rec_not
  FROM public.interview_feedback ifb
  JOIN public.hiring_campaigns hc ON hc.id = ifb.campaign_id
  JOIN public.applications a ON a.id = ifb.application_id
  WHERE hc.company_id = v_company.id
    AND (p_campaign_id IS NULL OR ifb.campaign_id = p_campaign_id)
    AND (p_start_date IS NULL OR a.applied_at::date >= p_start_date)
    AND (p_end_date IS NULL OR a.applied_at::date <= p_end_date);

  RETURN jsonb_build_object(
    'source', 'rpc_server_aggregated',
    'company', jsonb_build_object(
      'id', v_company.id,
      'company_name', v_company.company_name
    ),
    'filters', jsonb_build_object(
      'campaign_id', p_campaign_id,
      'campaign_name', v_campaign_name,
      'start_date', p_start_date,
      'end_date', p_end_date
    ),
    'campaigns', v_campaigns,
    'kpis', jsonb_build_object(
      'total_campaigns', v_total_campaigns,
      'active_campaigns', v_active_campaigns,
      'closed_campaigns', v_closed_campaigns,
      'draft_campaigns', v_draft_campaigns,
      'applications_received', v_apps_received,
      'assignments_submitted', v_assignments_submitted,
      'under_evaluation', v_under_evaluation,
      'candidates_shortlisted', v_shortlisted,
      'interviews_completed', v_interviews_completed,
      'candidates_selected', v_selected,
      'waitlisted_count', v_waitlisted,
      'not_selected_count', v_not_selected,
      'offers_drafted', v_offers_drafted,
      'offers_sent', v_offers_sent,
      'offers_accepted', v_offers_accepted,
      'offers_declined', v_offers_declined,
      'offers_expired', v_offers_expired
    ),
    'funnel', v_funnel,
    'campaign_performance', v_campaign_perf,
    'applications_over_time', v_over_time,
    'score_distribution', v_score_dist,
    'candidate_insights', jsonb_build_object(
      'evaluated_count', v_eval_count,
      'mock_evaluated_count', v_mock_eval_count,
      'live_evaluated_count', v_live_eval_count,
      'avg_overall_score', v_avg_overall,
      'avg_technical_score', v_avg_technical,
      'avg_problem_solving_score', v_avg_problem,
      'avg_completeness_score', v_avg_completeness,
      'top_demonstrated_skills', v_top_skills,
      'observed_skill_gaps', v_skill_gaps,
      'interview_trends', jsonb_build_object(
        'feedback_count', v_fb_count,
        'avg_technical_knowledge', v_fb_tech,
        'avg_problem_solving', v_fb_prob,
        'avg_role_specific_skills', v_fb_role,
        'avg_job_relevant_communication', v_fb_comm,
        'avg_overall_assessment', v_fb_overall,
        'recommendations', jsonb_build_object(
          'strong_select', v_rec_strong,
          'select', v_rec_select,
          'hold', v_rec_hold,
          'not_selected', v_rec_not
        )
      )
    ),
    'decision_offer_breakdown', jsonb_build_object(
      'decisions', jsonb_build_object(
        'selected', v_selected,
        'waitlisted', v_waitlisted,
        'not_selected', v_not_selected,
        'pending', v_pending_decision
      ),
      'offers', jsonb_build_object(
        'drafted', v_offers_drafted,
        'sent', v_offers_sent,
        'accepted', v_offers_accepted,
        'declined', v_offers_declined,
        'expired', v_offers_expired
      )
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_company_analytics_snapshot(UUID, DATE, DATE) TO authenticated;
