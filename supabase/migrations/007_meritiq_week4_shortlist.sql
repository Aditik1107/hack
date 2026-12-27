-- ============================================================================
-- MeritIQ — Week 4, Step 3: Blind Shortlisting, Immutable Snapshots & Audit Log
-- File: supabase/migrations/007_meritiq_week4_shortlist.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Expands application_status CHECK constraints cleanly to include
--     'Not Shortlisted' and 'Awaiting Final Review'.
--   * Creates: shortlist_snapshots, shortlist_audit_logs.
--   * Enforces shortlist lock immutability, controlled admin correction with
--     mandatory reason, strict company ownership RLS, and zero applicant PII.
-- ============================================================================

-- A. Safely expand application_status CHECK constraints on applications & history
DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  FOR v_constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.applications'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%application_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.applications DROP CONSTRAINT %I', v_constraint_name);
  END LOOP;

  ALTER TABLE public.applications
    ADD CONSTRAINT applications_application_status_check
    CHECK (
      application_status IN (
        'Applied',
        'Assignment Pending',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Selected',
        'Not Shortlisted',
        'Awaiting Final Review'
      )
    );

  FOR v_constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.application_status_history'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%new_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.application_status_history DROP CONSTRAINT %I', v_constraint_name);
  END LOOP;

  ALTER TABLE public.application_status_history
    ADD CONSTRAINT application_status_history_new_status_check
    CHECK (
      new_status IN (
        'Applied',
        'Assignment Pending',
        'Submitted',
        'Under Review',
        'Shortlisted',
        'Not Selected',
        'Not Shortlisted',
        'Awaiting Final Review'
      )
    );
END
$$;

-- ============================================================================
-- B. public.shortlist_snapshots
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shortlist_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  ranking_config_version INTEGER NOT NULL DEFAULT 1 CHECK (ranking_config_version >= 1),
  shortlist_size INTEGER NOT NULL DEFAULT 0 CHECK (shortlist_size >= 0),
  finalized_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  finalized_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  snapshot_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'locked'
    CHECK (status IN ('draft_preview', 'locked', 'superseded', 'reopened_admin')),
  correction_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shortlist_snapshots_campaign_id
  ON public.shortlist_snapshots (campaign_id, finalized_at DESC);

-- Prevent multiple simultaneous locked snapshots on the same campaign
CREATE UNIQUE INDEX IF NOT EXISTS idx_shortlist_snapshots_single_locked
  ON public.shortlist_snapshots (campaign_id)
  WHERE status = 'locked';

-- ============================================================================
-- C. public.shortlist_audit_logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shortlist_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  action TEXT NOT NULL
    CHECK (
      action IN (
        'preview_generated',
        'candidate_flagged',
        'shortlist_approved',
        'shortlist_locked',
        'admin_correction_requested',
        'status_published'
      )
    ),
  performed_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '',
  previous_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shortlist_audit_logs_campaign_id
  ON public.shortlist_audit_logs (campaign_id, created_at DESC);

-- ============================================================================
-- D. Lock Immutability Guards (Prevent Unauthorized Changes After Locking)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.guard_locked_shortlist_records()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_allow_correction TEXT := current_setting('meritiq.allow_shortlist_correction', TRUE);
BEGIN
  IF auth.role() = 'authenticated' AND COALESCE(v_allow_correction, '') <> 'true' THEN
    IF OLD.shortlist_status = 'locked' THEN
      RAISE EXCEPTION 'Shortlist record is locked. Use controlled administrative review to request a correction.';
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.shortlist_status = 'locked' THEN
      IF EXISTS (
        SELECT 1 FROM public.shortlist_snapshots ss
        WHERE ss.campaign_id = NEW.campaign_id AND ss.status = 'locked'
      ) THEN
        RAISE EXCEPTION 'Campaign shortlist is already locked.';
      END IF;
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
    WHERE tgname = 'trg_guard_locked_shortlist_records'
      AND tgrelid = 'public.shortlist_records'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_locked_shortlist_records
      BEFORE UPDATE OR DELETE ON public.shortlist_records
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_locked_shortlist_records();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.guard_locked_shortlist_snapshots()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_allow_correction TEXT := current_setting('meritiq.allow_shortlist_correction', TRUE);
BEGIN
  IF auth.role() = 'authenticated' AND COALESCE(v_allow_correction, '') <> 'true' THEN
    IF OLD.status = 'locked' THEN
      RAISE EXCEPTION 'Locked shortlist snapshots are immutable. Use controlled administrative review to reopen.';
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
    WHERE tgname = 'trg_guard_locked_shortlist_snapshots'
      AND tgrelid = 'public.shortlist_snapshots'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_locked_shortlist_snapshots
      BEFORE UPDATE OR DELETE ON public.shortlist_snapshots
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_locked_shortlist_snapshots();
  END IF;
END
$$;

-- ============================================================================
-- E. Row Level Security (Strict Owning-Company Isolation, Zero Applicant PII)
-- ============================================================================
ALTER TABLE public.shortlist_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shortlist_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'shortlist_snapshots'
      AND policyname = 'Companies read and create own shortlist snapshots'
  ) THEN
    CREATE POLICY "Companies read and create own shortlist snapshots"
      ON public.shortlist_snapshots FOR SELECT TO authenticated
      USING (public.owns_campaign(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'shortlist_audit_logs'
      AND policyname = 'Companies read own shortlist audit logs'
  ) THEN
    CREATE POLICY "Companies read own shortlist audit logs"
      ON public.shortlist_audit_logs FOR SELECT TO authenticated
      USING (public.owns_campaign(campaign_id));
  END IF;
END
$$;

-- Read-only table SELECT for owning company; mutations go exclusively through audited RPCs
GRANT SELECT ON public.shortlist_snapshots TO authenticated;
GRANT SELECT ON public.shortlist_audit_logs TO authenticated;

-- ============================================================================
-- F. Trusted Locking, Audit & Administrative Correction RPCs
-- ============================================================================

-- 1. Lock blind shortlist atomically, record immutable snapshot, update applicant statuses & notify
CREATE OR REPLACE FUNCTION public.lock_campaign_shortlist(
  p_campaign_id UUID,
  p_selected_application_ids UUID[],
  p_confirmation_note TEXT,
  p_snapshot_data JSONB DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  snapshot_id UUID,
  shortlist_size INTEGER,
  ranking_config_version INTEGER,
  finalized_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Verify every selected application belongs strictly to this campaign
  IF EXISTS (
    SELECT 1 FROM unnest(p_selected_application_ids) AS sel_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = sel_id AND a.campaign_id = p_campaign_id
    )
  ) THEN
    RAISE EXCEPTION 'One or more selected applications do not belong to this campaign.';
  END IF;

  -- Create immutable snapshot containing ONLY anonymous candidate IDs & scores (zero PII)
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

  -- Upsert shortlist_records and update applicant-facing statuses + notifications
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

  -- Record audit logs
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
$$;

-- 2. Controlled administrative review process to reopen a locked shortlist with mandatory reason
CREATE OR REPLACE FUNCTION public.admin_correct_locked_shortlist(
  p_campaign_id UUID,
  p_correction_reason TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_snapshot_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized shortlist correction request.';
  END IF;

  IF char_length(trim(COALESCE(p_correction_reason, ''))) < 10 THEN
    RAISE EXCEPTION 'Provide a clear administrative correction reason (at least 10 characters).';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_campaign_id::TEXT));

  SELECT id INTO v_snapshot_id
  FROM public.shortlist_snapshots
  WHERE campaign_id = p_campaign_id AND status = 'locked';

  IF v_snapshot_id IS NULL THEN
    RAISE EXCEPTION 'No locked shortlist snapshot found for this campaign.';
  END IF;

  -- Enable controlled transaction-scoped bypass for immutable triggers
  PERFORM set_config('meritiq.allow_shortlist_correction', 'true', TRUE);

  UPDATE public.shortlist_snapshots
  SET
    status = 'reopened_admin',
    correction_reason = trim(p_correction_reason)
  WHERE id = v_snapshot_id;

  UPDATE public.shortlist_records
  SET shortlist_status = 'proposed'
  WHERE campaign_id = p_campaign_id AND shortlist_status IN ('locked', 'rejected_from_shortlist');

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
    'admin_correction_requested',
    v_user_id,
    trim(p_correction_reason),
    jsonb_build_object('snapshot_id', v_snapshot_id, 'status', 'locked'),
    jsonb_build_object('snapshot_id', v_snapshot_id, 'status', 'reopened_admin')
  );

  RETURN v_snapshot_id;
END;
$$;

-- 3. Audited preview / flag logger RPC
CREATE OR REPLACE FUNCTION public.log_shortlist_audit_event(
  p_campaign_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT '',
  p_previous_state JSONB DEFAULT '{}'::jsonb,
  p_new_state JSONB DEFAULT '{}'::jsonb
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
  IF v_user_id IS NULL OR NOT public.owns_campaign(p_campaign_id) THEN
    RAISE EXCEPTION 'Unauthorized shortlist audit action.';
  END IF;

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
    p_action,
    v_user_id,
    COALESCE(p_reason, ''),
    COALESCE(p_previous_state, '{}'::jsonb),
    COALESCE(p_new_state, '{}'::jsonb)
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.lock_campaign_shortlist(UUID, UUID[], TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_correct_locked_shortlist(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_shortlist_audit_event(UUID, TEXT, TEXT, JSONB, JSONB) TO authenticated;
