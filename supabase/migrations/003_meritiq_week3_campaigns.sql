-- ============================================================================
-- MeritIQ — Week 3: Hiring Campaigns, Skills, Assignments & Criteria Migration
-- File: supabase/migrations/003_meritiq_week3_campaigns.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Does NOT drop existing tables, data, triggers, or policies.
--   * Creates: hiring_campaigns, campaign_skills, campaign_assignments,
--     campaign_evaluation_criteria.
--   * Enforces strict company-ownership RLS and open-published-only applicant reads.
--   * Keeps confidential evaluation criteria / internal notes strictly private to
--     the owning company.
-- ============================================================================

-- A. public.hiring_campaigns
CREATE TABLE IF NOT EXISTS public.hiring_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  company_name_snapshot TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL CHECK (char_length(trim(job_title)) > 0),
  job_description TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  job_type TEXT NOT NULL DEFAULT 'Full-time'
    CHECK (job_type IN ('Full-time', 'Internship', 'Part-time')),
  work_mode TEXT NOT NULL DEFAULT 'Remote'
    CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
  job_location TEXT NOT NULL DEFAULT '',
  vacancies INTEGER NOT NULL DEFAULT 1 CHECK (vacancies >= 1 AND vacancies <= 500),
  application_deadline DATE NULL,
  min_experience_years NUMERIC(4, 1) NOT NULL DEFAULT 0
    CHECK (min_experience_years >= 0 AND min_experience_years <= 50),
  education_requirement TEXT NULL,
  max_shortlist_size INTEGER NOT NULL DEFAULT 10
    CHECK (max_shortlist_size >= 1 AND max_shortlist_size <= 500),
  min_qualifying_score NUMERIC(5, 2) NOT NULL DEFAULT 70
    CHECK (min_qualifying_score >= 0 AND min_qualifying_score <= 100),
  require_technical_questions BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'closed')),
  published_at TIMESTAMPTZ NULL,
  closed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hiring_campaigns_company_id
  ON public.hiring_campaigns(company_id);
CREATE INDEX IF NOT EXISTS idx_hiring_campaigns_status
  ON public.hiring_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_hiring_campaigns_work_mode
  ON public.hiring_campaigns(work_mode);
CREATE INDEX IF NOT EXISTS idx_hiring_campaigns_deadline
  ON public.hiring_campaigns(application_deadline);

CREATE OR REPLACE FUNCTION public.sync_hiring_campaign_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  resolved_company_name TEXT;
BEGIN
  IF auth.role() = 'authenticated' AND TG_OP = 'UPDATE' AND NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'Cannot reassign campaign ownership';
  END IF;

  SELECT NULLIF(trim(company_name), '')
  INTO resolved_company_name
  FROM public.companies
  WHERE id = NEW.company_id;

  IF resolved_company_name IS NOT NULL THEN
    NEW.company_name_snapshot := resolved_company_name;
  END IF;

  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    NEW.published_at := COALESCE(NEW.published_at, NOW());
  END IF;

  IF NEW.status = 'closed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'closed') THEN
    NEW.closed_at := COALESCE(NEW.closed_at, NOW());
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hiring_campaigns_sync' AND tgrelid = 'public.hiring_campaigns'::regclass
  ) THEN
    CREATE TRIGGER trg_hiring_campaigns_sync
      BEFORE INSERT OR UPDATE ON public.hiring_campaigns
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_hiring_campaign_metadata();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hiring_campaigns_updated_at' AND tgrelid = 'public.hiring_campaigns'::regclass
  ) THEN
    CREATE TRIGGER trg_hiring_campaigns_updated_at
      BEFORE UPDATE ON public.hiring_campaigns
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- B. public.campaign_skills
CREATE TABLE IF NOT EXISTS public.campaign_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL CHECK (char_length(trim(skill_name)) > 0),
  skill_category TEXT NOT NULL
    CHECK (skill_category IN ('required_technical', 'preferred_technical', 'soft_skill')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_campaign_skills_unique
  ON public.campaign_skills (campaign_id, skill_category, lower(trim(skill_name)));
CREATE INDEX IF NOT EXISTS idx_campaign_skills_campaign_id
  ON public.campaign_skills (campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_skills_name_lower
  ON public.campaign_skills (lower(trim(skill_name)));

-- C. public.campaign_assignments
CREATE TABLE IF NOT EXISTS public.campaign_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  assignment_title TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  submission_deadline TIMESTAMPTZ NULL,
  accepted_formats TEXT[] NOT NULL DEFAULT ARRAY['GitHub Repository', 'PDF Report'],
  evaluation_rubric TEXT NOT NULL DEFAULT '',
  reference_file_path TEXT NULL,
  reference_file_name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_assignments_campaign_id
  ON public.campaign_assignments (campaign_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_campaign_assignments_updated_at' AND tgrelid = 'public.campaign_assignments'::regclass
  ) THEN
    CREATE TRIGGER trg_campaign_assignments_updated_at
      BEFORE UPDATE ON public.campaign_assignments
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- D. public.campaign_evaluation_criteria (Strictly confidential to owning company)
CREATE TABLE IF NOT EXISTS public.campaign_evaluation_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL UNIQUE REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  required_capabilities TEXT NOT NULL DEFAULT '',
  problem_solving_expectations TEXT NOT NULL DEFAULT '',
  project_requirements TEXT NOT NULL DEFAULT '',
  evaluation_parameters JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_format TEXT NOT NULL DEFAULT '',
  internal_reviewer_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_eval_criteria_campaign_id
  ON public.campaign_evaluation_criteria (campaign_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_campaign_eval_criteria_updated_at' AND tgrelid = 'public.campaign_evaluation_criteria'::regclass
  ) THEN
    CREATE TRIGGER trg_campaign_eval_criteria_updated_at
      BEFORE UPDATE ON public.campaign_evaluation_criteria
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- ============================================================================
-- Security Helpers & Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.hiring_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_evaluation_criteria ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.owns_campaign(campaign_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.hiring_campaigns hc
    JOIN public.companies c ON c.id = hc.company_id
    JOIN public.users u ON u.id = c.user_id
    WHERE hc.id = campaign_uuid
      AND c.user_id = auth.uid()
      AND u.role = 'company'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_open_published_campaign(campaign_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.hiring_campaigns hc
    WHERE hc.id = campaign_uuid
      AND hc.status = 'published'
      AND (hc.application_deadline IS NULL OR hc.application_deadline >= CURRENT_DATE)
  );
$$;

DO $$
BEGIN
  -- hiring_campaigns: owning company full management
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hiring_campaigns' AND policyname = 'Companies manage own campaigns'
  ) THEN
    CREATE POLICY "Companies manage own campaigns"
      ON public.hiring_campaigns
      FOR ALL
      TO authenticated
      USING (public.owns_company(company_id))
      WITH CHECK (public.owns_company(company_id));
  END IF;

  -- hiring_campaigns: applicants can read ONLY published open campaigns
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hiring_campaigns' AND policyname = 'Applicants read published open campaigns'
  ) THEN
    CREATE POLICY "Applicants read published open campaigns"
      ON public.hiring_campaigns
      FOR SELECT
      TO authenticated
      USING (
        public.current_user_role() = 'applicant'
        AND status = 'published'
        AND (application_deadline IS NULL OR application_deadline >= CURRENT_DATE)
      );
  END IF;

  -- campaign_skills: owning company full management
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_skills' AND policyname = 'Companies manage own campaign skills'
  ) THEN
    CREATE POLICY "Companies manage own campaign skills"
      ON public.campaign_skills
      FOR ALL
      TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  -- campaign_skills: applicants read skills for published open campaigns only
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_skills' AND policyname = 'Applicants read published campaign skills'
  ) THEN
    CREATE POLICY "Applicants read published campaign skills"
      ON public.campaign_skills
      FOR SELECT
      TO authenticated
      USING (
        public.current_user_role() = 'applicant'
        AND public.is_open_published_campaign(campaign_id)
      );
  END IF;

  -- campaign_assignments: owning company full management
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_assignments' AND policyname = 'Companies manage own campaign assignments'
  ) THEN
    CREATE POLICY "Companies manage own campaign assignments"
      ON public.campaign_assignments
      FOR ALL
      TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;

  -- campaign_assignments: applicants read assignments for published open campaigns only
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_assignments' AND policyname = 'Applicants read published campaign assignments'
  ) THEN
    CREATE POLICY "Applicants read published campaign assignments"
      ON public.campaign_assignments
      FOR SELECT
      TO authenticated
      USING (
        public.current_user_role() = 'applicant'
        AND public.is_open_published_campaign(campaign_id)
      );
  END IF;

  -- campaign_evaluation_criteria: strictly owning company only (confidential)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_evaluation_criteria' AND policyname = 'Companies manage own evaluation criteria'
  ) THEN
    CREATE POLICY "Companies manage own evaluation criteria"
      ON public.campaign_evaluation_criteria
      FOR ALL
      TO authenticated
      USING (public.owns_campaign(campaign_id))
      WITH CHECK (public.owns_campaign(campaign_id));
  END IF;
END
$$;

-- Least-privilege table & helper grants for authenticated users (zero anon grants)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hiring_campaigns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_skills TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_evaluation_criteria TO authenticated;
GRANT EXECUTE ON FUNCTION public.owns_campaign(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_open_published_campaign(UUID) TO authenticated;

-- ============================================================================
-- Private Storage Bucket for Optional Assignment Reference Files
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campaign-references',
  'campaign-references',
  FALSE,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'text/plain',
    'text/markdown',
    'text/csv',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 10485760;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies upload own campaign reference files'
  ) THEN
    CREATE POLICY "Companies upload own campaign reference files"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'campaign-references'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies manage own campaign reference files'
  ) THEN
    CREATE POLICY "Companies manage own campaign reference files"
      ON storage.objects FOR ALL TO authenticated
      USING (
        bucket_id = 'campaign-references'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      )
      WITH CHECK (
        bucket_id = 'campaign-references'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants read published campaign reference files'
  ) THEN
    CREATE POLICY "Applicants read published campaign reference files"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'campaign-references'
        AND public.current_user_role() = 'applicant'
        AND EXISTS (
          SELECT 1
          FROM public.campaign_assignments ca
          JOIN public.hiring_campaigns hc ON hc.id = ca.campaign_id
          WHERE ca.reference_file_path = storage.objects.name
            AND hc.status = 'published'
            AND (hc.application_deadline IS NULL OR hc.application_deadline >= CURRENT_DATE)
        )
      );
  END IF;
END
$$;
