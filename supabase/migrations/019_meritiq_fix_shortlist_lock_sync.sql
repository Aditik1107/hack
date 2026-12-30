-- ============================================================================
-- MeritIQ Migration 019: Synchronize Blind Shortlist Locking & Snapshot Guard
-- Ensures shortlist_records can never become "locked" without a corresponding
-- locked shortlist_snapshots record, and repairs any orphaned locked rows.
-- ============================================================================

-- 1. Repair any orphaned shortlist_records stuck at 'locked'/'rejected_from_shortlist'
-- when their campaign does not yet have a locked shortlist_snapshots row.
DO $$
BEGIN
  PERFORM set_config('meritiq.allow_shortlist_correction', 'true', TRUE);

  UPDATE public.shortlist_records sr
  SET shortlist_status = CASE
    WHEN sr.shortlist_status = 'locked' THEN 'approved'
    ELSE 'proposed'
  END
  WHERE sr.shortlist_status IN ('locked', 'rejected_from_shortlist')
    AND NOT EXISTS (
      SELECT 1
      FROM public.shortlist_snapshots ss
      WHERE ss.campaign_id = sr.campaign_id
        AND ss.status = 'locked'
    );
END
$$;

-- 2. Harden lock_campaign_shortlist so orphaned shortlist_records rows do not
-- block locking when no locked shortlist_snapshots row exists.
CREATE OR REPLACE FUNCTION public.lock_campaign_shortlist(
  p_campaign_id UUID,
  p_selected_application_ids UUID[],
  p_confirmation_note TEXT,
  p_snapshot_data JSONB DEFAULT '{}'::jsonb
)
RETURNS TABLE(
  snapshot_id UUID,
  shortlist_size INTEGER,
  ranking_config_version INTEGER,
  finalized_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid();
  v_max_size INTEGER := 10;
  v_config_ver INTEGER := 1;
  v_count INTEGER := COALESCE(array_length(p_selected_application_ids, 1), 0);
  v_now TIMESTAMPTZ := NOW();
  v_snapshot_id UUID;
  v_app RECORD;
  v_next_status TEXT;
  v_eval_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized shortlist lock attempt.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));

  IF EXISTS (
    SELECT 1 FROM public.shortlist_snapshots ss
    WHERE ss.campaign_id = p_campaign_id AND ss.status = 'locked'
  ) THEN
    RAISE EXCEPTION 'Shortlist is already locked for this campaign. Request an administrative correction first.';
  END IF;

  SELECT
    COALESCE(cfg.maximum_shortlist_size, hc.max_shortlist_size),
    COALESCE(cfg.config_version, 1)
  INTO v_max_size, v_config_ver
  FROM public.hiring_campaigns hc
  LEFT JOIN public.campaign_ranking_configs cfg ON cfg.campaign_id = hc.id
  WHERE hc.id = p_campaign_id;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Select at least one candidate to lock the shortlist.';
  END IF;

  IF v_count > v_max_size THEN
    RAISE EXCEPTION 'Selected shortlist size (%) exceeds maximum limit (%).', v_count, v_max_size;
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_selected_application_ids) AS sel_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = sel_id AND a.campaign_id = p_campaign_id
    )
  ) THEN
    RAISE EXCEPTION 'One or more selected applications do not belong to this campaign.';
  END IF;

  -- Snapshot lock check passed above; allow updating any stale/orphaned shortlist_records rows safely
  PERFORM set_config('meritiq.allow_shortlist_correction', 'true', TRUE);

  INSERT INTO public.shortlist_snapshots (
    campaign_id,
    ranking_config_version,
    shortlist_size,
    finalized_by,
    finalized_at,
    snapshot_data,
    status
  )
  VALUES (
    p_campaign_id,
    v_config_ver,
    v_count,
    v_user_id,
    v_now,
    COALESCE(p_snapshot_data, '{}'::jsonb),
    'locked'
  )
  RETURNING id INTO v_snapshot_id;

  FOR v_app IN
    SELECT
      a.id AS app_id,
      a.application_status,
      ap.user_id AS applicant_user_id,
      hc.job_title,
      COALESCE(cr.evaluation_status, 'pending') AS ranking_eval_status
    FROM public.applications a
    JOIN public.applicant_profiles ap ON ap.id = a.applicant_id
    JOIN public.hiring_campaigns hc ON hc.id = a.campaign_id
    LEFT JOIN public.candidate_rankings cr ON cr.application_id = a.id
    WHERE a.campaign_id = p_campaign_id
  LOOP
    IF v_app.app_id = ANY(p_selected_application_ids) THEN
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
        'locked',
        v_user_id,
        v_now,
        COALESCE(p_confirmation_note, '')
      )
      ON CONFLICT (application_id) DO UPDATE
      SET
        shortlist_status = 'locked',
        approved_by = v_user_id,
        approved_at = v_now,
        reviewer_confirmation_note = COALESCE(p_confirmation_note, '');

      v_next_status := 'Shortlisted';
    ELSE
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
        'rejected_from_shortlist',
        v_user_id,
        v_now,
        COALESCE(p_confirmation_note, '')
      )
      ON CONFLICT (application_id) DO UPDATE
      SET
        shortlist_status = 'rejected_from_shortlist',
        approved_by = v_user_id,
        approved_at = v_now,
        reviewer_confirmation_note = COALESCE(p_confirmation_note, '');

      v_eval_status := v_app.ranking_eval_status;
      v_next_status := CASE
        WHEN v_eval_status IN ('pending', 'provisional', 'needs_review') THEN 'Awaiting Final Review'
        ELSE 'Not Shortlisted'
      END;
    END IF;

    IF v_app.application_status IS DISTINCT FROM v_next_status THEN
      UPDATE public.applications
      SET application_status = v_next_status
      WHERE id = v_app.app_id;

      INSERT INTO public.application_status_history (application_id, previous_status, new_status)
      VALUES (v_app.app_id, v_app.application_status, v_next_status);

      INSERT INTO public.notifications (user_id, application_id, campaign_id, type, title, message)
      VALUES (
        v_app.applicant_user_id,
        v_app.app_id,
        p_campaign_id,
        'status_changed',
        'Shortlist Status Published',
        format('Your application status for %s has been updated to: %s.', v_app.job_title, v_next_status)
      );
    END IF;
  END LOOP;

  INSERT INTO public.shortlist_audit_logs (
    campaign_id,
    action,
    performed_by,
    reason,
    previous_state,
    new_state
  )
  VALUES (
    p_campaign_id,
    'shortlist_locked',
    v_user_id,
    COALESCE(NULLIF(trim(p_confirmation_note), ''), 'Authorized company shortlist lock'),
    jsonb_build_object('status', 'unlocked'),
    jsonb_build_object(
      'status', 'locked',
      'snapshot_id', v_snapshot_id,
      'shortlist_size', v_count,
      'ranking_config_version', v_config_ver
    )
  );

  INSERT INTO public.shortlist_audit_logs (
    campaign_id,
    action,
    performed_by,
    reason,
    new_state
  )
  VALUES (
    p_campaign_id,
    'status_published',
    v_user_id,
    'Notified campaign applicants of shortlist outcome without revealing peer rankings or PII',
    jsonb_build_object('shortlist_size', v_count, 'snapshot_id', v_snapshot_id)
  );

  RETURN QUERY SELECT v_snapshot_id, v_count, v_config_ver, v_now;
END;
$function$;

-- 3. Keep finalize_company_shortlist consistent with lock_campaign_shortlist
-- so passing p_lock_shortlist = TRUE also creates a shortlist_snapshots row.
CREATE OR REPLACE FUNCTION public.finalize_company_shortlist(
  p_campaign_id UUID,
  p_application_ids UUID[],
  p_confirmation_note TEXT DEFAULT ''::text,
  p_lock_shortlist BOOLEAN DEFAULT false
)
RETURNS TABLE(
  shortlisted_count INTEGER,
  shortlist_status TEXT,
  approved_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id UUID := auth.uid();
  v_max_size INTEGER := 10;
  v_config_ver INTEGER := 1;
  v_target_status TEXT := CASE WHEN p_lock_shortlist THEN 'locked' ELSE 'approved' END;
  v_now TIMESTAMPTZ := NOW();
  v_count INTEGER := COALESCE(array_length(p_application_ids, 1), 0);
  v_app RECORD;
  v_snapshot_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized shortlist approval.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));

  IF EXISTS (
    SELECT 1 FROM public.shortlist_snapshots ss
    WHERE ss.campaign_id = p_campaign_id AND ss.status = 'locked'
  ) THEN
    RAISE EXCEPTION 'Shortlist is already locked for this campaign. Request an administrative correction first.';
  END IF;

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

  PERFORM set_config('meritiq.allow_shortlist_correction', 'true', TRUE);

  IF p_lock_shortlist THEN
    INSERT INTO public.shortlist_snapshots (
      campaign_id,
      ranking_config_version,
      shortlist_size,
      finalized_by,
      finalized_at,
      snapshot_data,
      status
    )
    VALUES (
      p_campaign_id,
      v_config_ver,
      v_count,
      v_user_id,
      v_now,
      jsonb_build_object(
        'ranking_config_version', v_config_ver,
        'selected_application_ids', p_application_ids
      ),
      'locked'
    )
    RETURNING id INTO v_snapshot_id;
  END IF;

  UPDATE public.shortlist_records
  SET
    shortlist_status = 'rejected_from_shortlist',
    approved_by = v_user_id,
    approved_at = v_now,
    reviewer_confirmation_note = COALESCE(p_confirmation_note, '')
  WHERE campaign_id = p_campaign_id
    AND NOT (application_id = ANY(p_application_ids));

  FOR v_app IN
    SELECT
      a.id AS app_id,
      a.application_status,
      ap.user_id AS applicant_user_id,
      hc.job_title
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
      'snapshot_id', v_snapshot_id,
      'confirmation_note', COALESCE(p_confirmation_note, '')
    )
  );

  IF p_lock_shortlist THEN
    INSERT INTO public.shortlist_audit_logs (
      campaign_id,
      action,
      performed_by,
      reason,
      previous_state,
      new_state
    )
    VALUES (
      p_campaign_id,
      'shortlist_locked',
      v_user_id,
      COALESCE(NULLIF(trim(p_confirmation_note), ''), 'Authorized company shortlist lock'),
      jsonb_build_object('status', 'unlocked'),
      jsonb_build_object(
        'status', 'locked',
        'snapshot_id', v_snapshot_id,
        'shortlist_size', v_count,
        'ranking_config_version', v_config_ver
      )
    );
  END IF;

  RETURN QUERY SELECT v_count, v_target_status, v_now;
END;
$function$;
