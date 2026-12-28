-- ============================================================================
-- MeritIQ — Migration 014: Fix PL/pgSQL OUT-parameter column conflicts in
--                          RETURNS TABLE RPC functions
-- Fixes:
--   `apply_to_campaign` and `submit_assignment_final` (plus shortlist RPCs)
--   declare RETURNS TABLE columns such as `application_id` that collide with
--   `ON CONFLICT (application_id)` under Postgres PL/pgSQL, throwing:
--     ERROR 42702: column reference "application_id" is ambiguous.
--   Adding `#variable_conflict use_column` resolves all table column targets
--   cleanly because all input parameters use `p_*` and locals use `v_*`.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.apply_to_campaign(p_campaign_id uuid)
RETURNS TABLE(
  application_id uuid,
  campaign_id uuid,
  anonymous_applicant_id text,
  application_status text,
  applied_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
#variable_conflict use_column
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
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required to apply.'; END IF;
  SELECT role INTO v_role FROM public.users WHERE id = v_user_id;
  IF v_role IS DISTINCT FROM 'applicant' THEN RAISE EXCEPTION 'Only applicant accounts can apply to hiring campaigns.'; END IF;
  SELECT id INTO v_applicant_id FROM public.applicant_profiles WHERE user_id = v_user_id;
  IF v_applicant_id IS NULL THEN RAISE EXCEPTION 'Complete your applicant profile before applying.'; END IF;
  SELECT hc.id, hc.job_title, hc.company_name_snapshot, hc.status, hc.application_deadline INTO v_campaign FROM public.hiring_campaigns hc WHERE hc.id = p_campaign_id;
  IF v_campaign.id IS NULL THEN RAISE EXCEPTION 'Hiring campaign not found.'; END IF;
  IF v_campaign.status IS DISTINCT FROM 'published' THEN RAISE EXCEPTION 'This hiring campaign is not currently open for applications.'; END IF;
  IF v_campaign.application_deadline IS NOT NULL AND v_campaign.application_deadline < CURRENT_DATE THEN RAISE EXCEPTION 'The application deadline for this campaign has passed.'; END IF;
  IF EXISTS (SELECT 1 FROM public.applications a WHERE a.campaign_id = p_campaign_id AND a.applicant_id = v_applicant_id) THEN RAISE EXCEPTION 'You have already applied to this campaign.'; END IF;
  SELECT EXISTS (SELECT 1 FROM public.campaign_assignments ca WHERE ca.campaign_id = p_campaign_id AND (char_length(trim(ca.assignment_title)) > 0 OR char_length(trim(ca.instructions)) > 0)) INTO v_has_assignment;
  v_initial_status := CASE WHEN v_has_assignment THEN 'Assignment Pending' ELSE 'Applied' END;
  LOOP
    v_attempts := v_attempts + 1;
    v_anon_id := 'MI-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.campaign_id = p_campaign_id AND a.anonymous_applicant_id = v_anon_id) OR v_attempts > 10;
  END LOOP;
  INSERT INTO public.applications (campaign_id, applicant_id, anonymous_applicant_id, application_status)
  VALUES (p_campaign_id, v_applicant_id, v_anon_id, v_initial_status)
  RETURNING id, public.applications.applied_at INTO v_app_id, v_applied_at;
  INSERT INTO public.application_status_history (application_id, previous_status, new_status) VALUES (v_app_id, NULL, 'Applied');
  IF v_initial_status = 'Assignment Pending' THEN
    INSERT INTO public.application_status_history (application_id, previous_status, new_status) VALUES (v_app_id, 'Applied', 'Assignment Pending');
  END IF;
  INSERT INTO public.assignment_submissions (application_id, submission_status) VALUES (v_app_id, 'draft') ON CONFLICT (application_id) DO NOTHING;
  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (v_user_id, v_app_id, p_campaign_id, 'application_submitted', 'Application Confirmed', format('You applied to %s (%s) with anonymous candidate ID %s.', v_campaign.job_title, v_campaign.company_name_snapshot, v_anon_id));
  IF v_has_assignment THEN
    INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
    VALUES (v_user_id, v_app_id, p_campaign_id, 'assignment_available', 'Practical Assignment Ready', format('Your practical assignment for %s is now unlocked in the Assignment Workspace.', v_campaign.job_title));
  END IF;
  RETURN QUERY SELECT v_app_id, p_campaign_id, v_anon_id, v_initial_status, v_applied_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_assignment_final(
  p_application_id uuid,
  p_submission_text text,
  p_file_path text,
  p_file_name text,
  p_file_size_bytes bigint,
  p_submission_url text,
  p_integrity_signals jsonb
)
RETURNS TABLE(
  submission_id uuid,
  application_id uuid,
  submitted_at timestamp with time zone,
  application_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid();
  v_app RECORD;
  v_sub_id UUID;
  v_submitted_at TIMESTAMPTZ;
  v_campaign_title TEXT;
  v_allows_resub BOOLEAN := FALSE;
  v_existing_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_application(p_application_id) THEN RAISE EXCEPTION 'You are not authorized to submit for this application.'; END IF;
  SELECT a.id, a.campaign_id, a.application_status, hc.job_title, COALESCE(hc.allow_resubmission, FALSE) AS allow_resubmission INTO v_app
  FROM public.applications a JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id WHERE a.id = p_application_id;
  v_campaign_title := v_app.job_title;
  v_allows_resub := v_app.allow_resubmission;
  SELECT submission_status INTO v_existing_status FROM public.assignment_submissions WHERE public.assignment_submissions.application_id = p_application_id;
  IF v_existing_status = 'submitted' AND NOT v_allows_resub THEN RAISE EXCEPTION 'This assignment has already been finalized and locked.'; END IF;
  INSERT INTO public.assignment_submissions (application_id, submission_text, file_path, file_name, file_size_bytes, submission_url, submission_status, integrity_signals, submitted_at)
  VALUES (p_application_id, COALESCE(p_submission_text, ''), NULLIF(trim(COALESCE(p_file_path, '')), ''), NULLIF(trim(COALESCE(p_file_name, '')), ''), p_file_size_bytes, NULLIF(trim(COALESCE(p_submission_url, '')), ''), 'submitted', COALESCE(p_integrity_signals, '{}'::jsonb), NOW())
  ON CONFLICT (application_id) DO UPDATE SET
    submission_text = EXCLUDED.submission_text, file_path = EXCLUDED.file_path, file_name = EXCLUDED.file_name,
    file_size_bytes = EXCLUDED.file_size_bytes, submission_url = EXCLUDED.submission_url, submission_status = 'submitted',
    integrity_signals = EXCLUDED.integrity_signals, submitted_at = NOW()
  RETURNING id, public.assignment_submissions.submitted_at INTO v_sub_id, v_submitted_at;
  IF v_app.application_status IS DISTINCT FROM 'Submitted' THEN
    UPDATE public.applications SET application_status = 'Submitted' WHERE id = p_application_id;
    INSERT INTO public.application_status_history (application_id, previous_status, new_status) VALUES (p_application_id, v_app.application_status, 'Submitted');
  END IF;
  INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
  VALUES (v_user_id, p_application_id, v_app.campaign_id, 'assignment_submitted', 'Assignment Submitted Successfully', format('Your practical assignment submission for %s has been locked and timestamped.', v_campaign_title));
  RETURN QUERY SELECT v_sub_id, p_application_id, v_submitted_at, 'Submitted'::TEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_company_shortlist(
  p_campaign_id uuid,
  p_application_ids uuid[],
  p_confirmation_note text DEFAULT ''::text,
  p_lock_shortlist boolean DEFAULT false
)
RETURNS TABLE(
  shortlisted_count integer,
  shortlist_status text,
  approved_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid(); v_max_size INTEGER := 10; v_config_ver INTEGER := 1;
  v_target_status TEXT := CASE WHEN p_lock_shortlist THEN 'locked' ELSE 'approved' END;
  v_now TIMESTAMPTZ := NOW(); v_count INTEGER := COALESCE(array_length(p_application_ids, 1), 0); v_app RECORD;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN RAISE EXCEPTION 'Unauthorized shortlist approval.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));
  SELECT COALESCE(cfg.maximum_shortlist_size, hc.max_shortlist_size), COALESCE(cfg.config_version, 1) INTO v_max_size, v_config_ver
  FROM public.hiring_campaigns hc LEFT JOIN public.campaign_ranking_configs cfg ON cfg.campaign_id = hc.id WHERE hc.id = p_campaign_id;
  IF v_count = 0 THEN RAISE EXCEPTION 'Select at least one anonymous candidate to shortlist.'; END IF;
  IF v_count > v_max_size THEN RAISE EXCEPTION 'Selected candidates (%) exceed campaign maximum shortlist size (%).', v_count, v_max_size; END IF;
  UPDATE public.shortlist_records SET shortlist_status = 'rejected_from_shortlist', approved_by = v_user_id, approved_at = v_now, reviewer_confirmation_note = COALESCE(p_confirmation_note, '')
  WHERE campaign_id = p_campaign_id AND NOT (application_id = ANY(p_application_ids));
  FOR v_app IN
    SELECT a.id AS app_id, a.application_status, ap.user_id AS applicant_user_id, hc.job_title
    FROM public.applications a JOIN public.applicant_profiles ap ON ap.id = a.applicant_id JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    WHERE a.campaign_id = p_campaign_id AND a.id = ANY(p_application_ids)
  LOOP
    INSERT INTO public.shortlist_records (campaign_id, application_id, shortlist_status, approved_by, approved_at, reviewer_confirmation_note)
    VALUES (p_campaign_id, v_app.app_id, v_target_status, v_user_id, v_now, COALESCE(p_confirmation_note, ''))
    ON CONFLICT (application_id) DO UPDATE SET shortlist_status = v_target_status, approved_by = v_user_id, approved_at = v_now, reviewer_confirmation_note = COALESCE(p_confirmation_note, '');
    IF v_app.application_status IS DISTINCT FROM 'Shortlisted' THEN
      UPDATE public.applications SET application_status = 'Shortlisted' WHERE id = v_app.app_id;
      INSERT INTO public.application_status_history (application_id, previous_status, new_status) VALUES (v_app.app_id, v_app.application_status, 'Shortlisted');
      INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
      VALUES (v_app.applicant_user_id, v_app.app_id, p_campaign_id, 'status_changed', 'Shortlist Update', format('Congratulations! Your blind submission for %s has been shortlisted by the hiring team.', v_app.job_title));
    END IF;
  END LOOP;
  INSERT INTO public.ranking_audit_logs (campaign_id, triggered_by, trigger_reason, config_version, summary)
  VALUES (p_campaign_id, v_user_id, CASE WHEN p_lock_shortlist THEN 'shortlist_locked' ELSE 'shortlist_approved' END, v_config_ver, jsonb_build_object('shortlisted_count', v_count, 'shortlist_status', v_target_status, 'confirmation_note', COALESCE(p_confirmation_note, '')));
  RETURN QUERY SELECT v_count, v_target_status, v_now;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lock_campaign_shortlist(
  p_campaign_id uuid,
  p_selected_application_ids uuid[],
  p_confirmation_note text,
  p_snapshot_data jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE(
  snapshot_id uuid,
  shortlist_size integer,
  ranking_config_version integer,
  finalized_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid(); v_max_size INTEGER := 10; v_config_ver INTEGER := 1;
  v_count INTEGER := COALESCE(array_length(p_selected_application_ids, 1), 0); v_now TIMESTAMPTZ := NOW();
  v_snapshot_id UUID; v_app RECORD; v_next_status TEXT; v_eval_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN RAISE EXCEPTION 'Unauthorized shortlist lock attempt.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));
  IF EXISTS (SELECT 1 FROM public.shortlist_snapshots ss WHERE ss.campaign_id = p_campaign_id AND ss.status = 'locked') THEN RAISE EXCEPTION 'Shortlist is already locked for this campaign. Request an administrative correction first.'; END IF;
  SELECT COALESCE(cfg.maximum_shortlist_size, hc.max_shortlist_size), COALESCE(cfg.config_version, 1) INTO v_max_size, v_config_ver
  FROM public.hiring_campaigns hc LEFT JOIN public.campaign_ranking_configs cfg ON cfg.campaign_id = hc.id WHERE hc.id = p_campaign_id;
  IF v_count = 0 THEN RAISE EXCEPTION 'Select at least one candidate to lock the shortlist.'; END IF;
  IF v_count > v_max_size THEN RAISE EXCEPTION 'Selected shortlist size (%) exceeds maximum limit (%).', v_count, v_max_size; END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_selected_application_ids) AS sel_id WHERE NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.id = sel_id AND a.campaign_id = p_campaign_id)) THEN RAISE EXCEPTION 'One or more selected applications do not belong to this campaign.'; END IF;
  INSERT INTO public.shortlist_snapshots (campaign_id, ranking_config_version, shortlist_size, finalized_by, finalized_at, snapshot_data, status)
  VALUES (p_campaign_id, v_config_ver, v_count, v_user_id, v_now, COALESCE(p_snapshot_data, '{}'::jsonb), 'locked') RETURNING id INTO v_snapshot_id;
  FOR v_app IN
    SELECT a.id AS app_id, a.application_status, ap.user_id AS applicant_user_id, hc.job_title, COALESCE(cr.evaluation_status, 'pending') AS ranking_eval_status
    FROM public.applications a JOIN public.applicant_profiles ap ON ap.id = a.applicant_id JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id LEFT JOIN public.candidate_rankings cr ON cr.application_id = a.id
    WHERE a.campaign_id = p_campaign_id
  LOOP
    IF v_app.app_id = ANY(p_selected_application_ids) THEN
      INSERT INTO public.shortlist_records (campaign_id, application_id, shortlist_status, approved_by, approved_at, reviewer_confirmation_note)
      VALUES (p_campaign_id, v_app.app_id, 'locked', v_user_id, v_now, COALESCE(p_confirmation_note, ''))
      ON CONFLICT (application_id) DO UPDATE SET shortlist_status = 'locked', approved_by = v_user_id, approved_at = v_now, reviewer_confirmation_note = COALESCE(p_confirmation_note, '');
      v_next_status := 'Shortlisted';
    ELSE
      INSERT INTO public.shortlist_records (campaign_id, application_id, shortlist_status, approved_by, approved_at, reviewer_confirmation_note)
      VALUES (p_campaign_id, v_app.app_id, 'rejected_from_shortlist', v_user_id, v_now, COALESCE(p_confirmation_note, ''))
      ON CONFLICT (application_id) DO UPDATE SET shortlist_status = 'rejected_from_shortlist', approved_by = v_user_id, approved_at = v_now, reviewer_confirmation_note = COALESCE(p_confirmation_note, '');
      v_eval_status := v_app.ranking_eval_status;
      v_next_status := CASE WHEN v_eval_status IN ('pending', 'provisional', 'needs_review') THEN 'Awaiting Final Review' ELSE 'Not Shortlisted' END;
    END IF;
    IF v_app.application_status IS DISTINCT FROM v_next_status THEN
      UPDATE public.applications SET application_status = v_next_status WHERE id = v_app.app_id;
      INSERT INTO public.application_status_history (application_id, previous_status, new_status) VALUES (v_app.app_id, v_app.application_status, v_next_status);
      INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
      VALUES (v_app.applicant_user_id, v_app.app_id, p_campaign_id, 'status_changed', 'Shortlist Status Published', format('Your application status for %s has been updated to: %s.', v_app.job_title, v_next_status));
    END IF;
  END LOOP;
  INSERT INTO public.shortlist_audit_logs (campaign_id, action, performed_by, reason, previous_state, new_state)
  VALUES (p_campaign_id, 'shortlist_locked', v_user_id, COALESCE(NULLIF(trim(p_confirmation_note), ''), 'Authorized company shortlist lock'), jsonb_build_object('status', 'unlocked'), jsonb_build_object('status', 'locked', 'snapshot_id', v_snapshot_id, 'shortlist_size', v_count, 'ranking_config_version', v_config_ver));
  INSERT INTO public.shortlist_audit_logs (campaign_id, action, performed_by, reason, new_state)
  VALUES (p_campaign_id, 'status_published', v_user_id, 'Notified campaign applicants of shortlist outcome without revealing peer rankings or PII', jsonb_build_object('shortlist_size', v_count, 'snapshot_id', v_snapshot_id));
  RETURN QUERY SELECT v_snapshot_id, v_count, v_config_ver, v_now;
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_to_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_to_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_assignment_final(uuid, text, text, text, bigint, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_assignment_final(uuid, text, text, text, bigint, text, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.finalize_company_shortlist(uuid, uuid[], text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_company_shortlist(uuid, uuid[], text, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.lock_campaign_shortlist(uuid, uuid[], text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lock_campaign_shortlist(uuid, uuid[], text, jsonb) TO authenticated, service_role;
