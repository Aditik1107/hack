-- ============================================================================
-- MeritIQ Migration 017: Incursion 2027 FH-4 Additive Integrations
-- ============================================================================
-- Strictly additive & backward-compatible:
-- 1. public.rp4_proof_ledger        — Hash-only Rings RP-4 tamper-evident proof ledger (ZERO PII)
-- 2. public.human_review_decisions  — Mandatory reason audit log for /reviewer contradiction queue
-- 3. public.campaign_oa_configs     — Optional two_stage_gate_enabled & quiz_mix_preset columns
-- 4. public.interviews              — Optional interview_mode ('ai_interview' | 'meritiq_preferred' | 'manual_company')
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Rings RP-4 Hash-Only Proof-of-Work Ledger (ZERO PII by design)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rp4_proof_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  anonymous_applicant_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'assignment_submitted',
      'quiz_verified',
      'oa_submitted',
      'human_review_adjudicated',
      'shortlist_locked'
    )
  ),
  payload_sha256 TEXT NOT NULL,
  previous_hash TEXT NOT NULL DEFAULT 'GENESIS',
  version TEXT NOT NULL DEFAULT 'RP-4.v1',
  created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rp4_proof_ledger_application_id
  ON public.rp4_proof_ledger (application_id);
CREATE INDEX IF NOT EXISTS idx_rp4_proof_ledger_campaign_id
  ON public.rp4_proof_ledger (campaign_id);
CREATE INDEX IF NOT EXISTS idx_rp4_proof_ledger_created_at
  ON public.rp4_proof_ledger (created_at DESC);

ALTER TABLE public.rp4_proof_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rp4_select_scoped" ON public.rp4_proof_ledger;
CREATE POLICY "rp4_select_scoped"
  ON public.rp4_proof_ledger
  FOR SELECT
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (application_id IS NOT NULL AND public.owns_application(application_id))
    OR (application_id IS NOT NULL AND public.company_owns_application_campaign(application_id))
  );

DROP POLICY IF EXISTS "rp4_insert_scoped" ON public.rp4_proof_ledger;
CREATE POLICY "rp4_insert_scoped"
  ON public.rp4_proof_ledger
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (
      application_id IS NULL
      OR public.owns_application(application_id)
      OR public.company_owns_application_campaign(application_id)
    )
  );

-- ----------------------------------------------------------------------------
-- 2. Human Review Queue Adjudication Decisions (Contradiction Queue /reviewer)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.human_review_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  campaign_id UUID NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  anonymous_applicant_id TEXT NOT NULL,
  reviewer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('approve', 'hold', 'reject')),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 10),
  contradiction_summary TEXT NOT NULL DEFAULT '',
  rp4_hash TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_human_review_decisions_application_id
  ON public.human_review_decisions (application_id);
CREATE INDEX IF NOT EXISTS idx_human_review_decisions_reviewer_id
  ON public.human_review_decisions (reviewer_id);
CREATE INDEX IF NOT EXISTS idx_human_review_decisions_created_at
  ON public.human_review_decisions (created_at DESC);

ALTER TABLE public.human_review_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "human_review_select_scoped" ON public.human_review_decisions;
CREATE POLICY "human_review_select_scoped"
  ON public.human_review_decisions
  FOR SELECT
  TO authenticated
  USING (
    reviewer_id = (SELECT auth.uid())
    OR (application_id IS NOT NULL AND public.company_owns_application_campaign(application_id))
  );

DROP POLICY IF EXISTS "human_review_insert_scoped" ON public.human_review_decisions;
CREATE POLICY "human_review_insert_scoped"
  ON public.human_review_decisions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND (
      application_id IS NULL
      OR public.company_owns_application_campaign(application_id)
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Additive Two-Stage OA Gate & 30/40/30 Quiz Mix Columns on campaign_oa_configs
-- ----------------------------------------------------------------------------
ALTER TABLE public.campaign_oa_configs
  ADD COLUMN IF NOT EXISTS two_stage_gate_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS quiz_mix_preset TEXT NOT NULL DEFAULT 'fh4_30_40_30';

-- ----------------------------------------------------------------------------
-- 4. Additive Interview Mode Selector Column on public.interview_records
-- ----------------------------------------------------------------------------
ALTER TABLE public.interview_records
  ADD COLUMN IF NOT EXISTS interview_mode TEXT NOT NULL DEFAULT 'meritiq_preferred'
  CHECK (interview_mode IN ('ai_interview', 'meritiq_preferred', 'manual_company'));

GRANT SELECT, INSERT ON public.rp4_proof_ledger TO authenticated;
GRANT SELECT, INSERT ON public.human_review_decisions TO authenticated;
