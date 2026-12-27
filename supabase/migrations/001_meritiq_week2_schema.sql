-- ============================================================================
-- MeritIQ Week 2 — PostgreSQL Schema, Triggers, RLS & Private Storage Setup
-- ============================================================================
-- Run this script in your Supabase Project -> SQL Editor (or via Supabase CLI).
-- It is safe to re-run on a fresh database; objects use IF NOT EXISTS / OR REPLACE.
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Shared timestamp helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. Core Tables
-- ============================================================================

-- A. public.users (Common account table for applicants and companies)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('applicant', 'company')),
  email TEXT NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'pending_verification', 'suspended')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(lower(email));

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent clients from mutating role, id, or email directly through updates
CREATE OR REPLACE FUNCTION public.guard_users_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'authenticated' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Cannot modify user id';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Account role cannot be changed from client requests';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Account status cannot be modified directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_users_immutable ON public.users;
CREATE TRIGGER trg_guard_users_immutable
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_users_immutable_fields();

-- B. public.applicant_profiles
CREATE TABLE IF NOT EXISTS public.applicant_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  date_of_birth DATE NULL,
  current_location TEXT NOT NULL DEFAULT '',
  education_level TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  college_name TEXT NOT NULL DEFAULT '',
  graduation_year INTEGER NULL CHECK (graduation_year IS NULL OR (graduation_year >= 1970 AND graduation_year <= 2040)),
  cgpa NUMERIC(4, 2) NULL CHECK (cgpa IS NULL OR (cgpa >= 0 AND cgpa <= 10)),
  bio TEXT NOT NULL DEFAULT '',
  preferred_job_roles TEXT[] NOT NULL DEFAULT '{}',
  profile_completion INTEGER NOT NULL DEFAULT 0 CHECK (profile_completion >= 0 AND profile_completion <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applicant_profiles_user_id ON public.applicant_profiles(user_id);

DROP TRIGGER IF EXISTS trg_applicant_profiles_updated_at ON public.applicant_profiles;
CREATE TRIGGER trg_applicant_profiles_updated_at
  BEFORE UPDATE ON public.applicant_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- C. public.applicant_skills
CREATE TABLE IF NOT EXISTS public.applicant_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL CHECK (char_length(trim(skill_name)) > 0),
  proficiency_level TEXT NOT NULL DEFAULT 'Intermediate' CHECK (proficiency_level IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
  years_of_experience NUMERIC(4, 1) NULL CHECK (years_of_experience IS NULL OR (years_of_experience >= 0 AND years_of_experience <= 50)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_applicant_skills_unique_name
  ON public.applicant_skills (applicant_id, lower(trim(skill_name)));
CREATE INDEX IF NOT EXISTS idx_applicant_skills_applicant_id
  ON public.applicant_skills (applicant_id);

-- D. public.applicant_projects
CREATE TABLE IF NOT EXISTS public.applicant_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  project_title TEXT NOT NULL CHECK (char_length(trim(project_title)) > 0),
  project_description TEXT NOT NULL DEFAULT '',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  project_url TEXT NULL,
  github_url TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applicant_projects_applicant_id
  ON public.applicant_projects (applicant_id);

DROP TRIGGER IF EXISTS trg_applicant_projects_updated_at ON public.applicant_projects;
CREATE TRIGGER trg_applicant_projects_updated_at
  BEFORE UPDATE ON public.applicant_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- E. public.applicant_resumes
CREATE TABLE IF NOT EXISTS public.applicant_resumes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applicant_resumes_applicant_id
  ON public.applicant_resumes (applicant_id);

-- F. public.companies
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  company_website TEXT NOT NULL DEFAULT '',
  company_description TEXT NOT NULL DEFAULT '',
  recruiter_name TEXT NOT NULL DEFAULT '',
  recruiter_designation TEXT NOT NULL DEFAULT '',
  official_email TEXT NOT NULL DEFAULT '',
  contact_number TEXT NOT NULL DEFAULT '',
  company_size TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'under_review', 'verified', 'rejected')),
  profile_completion INTEGER NOT NULL DEFAULT 0 CHECK (profile_completion >= 0 AND profile_completion <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_user_id ON public.companies(user_id);
CREATE INDEX IF NOT EXISTS idx_companies_verification_status ON public.companies(verification_status);

DROP TRIGGER IF EXISTS trg_companies_updated_at ON public.companies;
CREATE TRIGGER trg_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent companies from self-verifying through client updates
CREATE OR REPLACE FUNCTION public.guard_companies_verification_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'authenticated' THEN
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Company verification status can only be updated by authorized review';
    END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Cannot reassign company ownership';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_companies_verification ON public.companies;
CREATE TRIGGER trg_guard_companies_verification
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_companies_verification_status();

-- G. public.company_documents
CREATE TABLE IF NOT EXISTS public.company_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_company_documents_company_id
  ON public.company_documents (company_id);

CREATE OR REPLACE FUNCTION public.guard_company_documents_review_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NEW.review_status IS DISTINCT FROM OLD.review_status THEN
    RAISE EXCEPTION 'Document review status cannot be modified by client requests';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_documents_review ON public.company_documents;
CREATE TRIGGER trg_guard_company_documents_review
  BEFORE UPDATE ON public.company_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_company_documents_review_status();

-- ============================================================================
-- 4. Trusted Server-Side Account Provisioning Trigger (auth.users -> public.users)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role TEXT;
  raw_role TEXT;
  preferred_roles TEXT[];
BEGIN
  -- Strictly allow only 'applicant' or 'company' from signup metadata; never allow elevated roles.
  raw_role := COALESCE(NEW.raw_user_meta_data->>'intended_role', NEW.raw_user_meta_data->>'role', 'applicant');
  IF raw_role = 'company' THEN
    assigned_role := 'company';
  ELSE
    assigned_role := 'applicant';
  END IF;

  INSERT INTO public.users (id, role, email, account_status, onboarding_completed)
  VALUES (
    NEW.id,
    assigned_role,
    COALESCE(NEW.email, ''),
    CASE WHEN NEW.email_confirmed_at IS NOT NULL THEN 'active' ELSE 'pending_verification' END,
    FALSE
  )
  ON CONFLICT (id) DO NOTHING;

  IF assigned_role = 'applicant' THEN
    preferred_roles := CASE
      WHEN jsonb_typeof(NEW.raw_user_meta_data->'preferred_job_roles') = 'array' THEN
        ARRAY(SELECT jsonb_array_elements_text(NEW.raw_user_meta_data->'preferred_job_roles'))
      WHEN NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'preferred_job_role', '')), '') IS NOT NULL THEN
        ARRAY[trim(NEW.raw_user_meta_data->>'preferred_job_role')]
      ELSE
        '{}'::TEXT[]
    END;

    INSERT INTO public.applicant_profiles (
      user_id,
      full_name,
      phone,
      current_location,
      education_level,
      degree,
      specialization,
      college_name,
      bio,
      preferred_job_roles
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'phone_number', NEW.raw_user_meta_data->>'phone', ''),
      COALESCE(NEW.raw_user_meta_data->>'current_location', ''),
      COALESCE(NEW.raw_user_meta_data->>'education_level', NEW.raw_user_meta_data->>'education', ''),
      COALESCE(NEW.raw_user_meta_data->>'degree', ''),
      COALESCE(NEW.raw_user_meta_data->>'specialization', ''),
      COALESCE(NEW.raw_user_meta_data->>'college_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'bio', ''),
      preferred_roles
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    INSERT INTO public.companies (
      user_id,
      company_name,
      industry,
      company_website,
      company_description,
      recruiter_name,
      recruiter_designation,
      official_email,
      contact_number,
      company_size,
      verification_status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'industry', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_website', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_description', ''),
      COALESCE(NEW.raw_user_meta_data->>'recruiter_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'recruiter_designation', ''),
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'contact_number', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_size', ''),
      'pending'
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Keep account_status synced when email_confirmed_at transitions from NULL -> NOT NULL
CREATE OR REPLACE FUNCTION public.handle_auth_user_verified()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    UPDATE public.users
    SET account_status = 'active'
    WHERE id = NEW.id AND account_status = 'pending_verification';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_verified ON auth.users;
CREATE TRIGGER on_auth_user_verified
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_verified();

-- ============================================================================
-- 5. Row Level Security (RLS) Policies
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_documents ENABLE ROW LEVEL SECURITY;

-- Helper functions to check role and ownership without recursive RLS traps
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.owns_applicant_profile(profile_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.applicant_profiles ap
    JOIN public.users u ON u.id = ap.user_id
    WHERE ap.id = profile_uuid
      AND ap.user_id = auth.uid()
      AND u.role = 'applicant'
  );
$$;

CREATE OR REPLACE FUNCTION public.owns_company(company_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.companies c
    JOIN public.users u ON u.id = c.user_id
    WHERE c.id = company_uuid
      AND c.user_id = auth.uid()
      AND u.role = 'company'
  );
$$;

-- Policies: public.users
DROP POLICY IF EXISTS "Users can view own account" ON public.users;
CREATE POLICY "Users can view own account"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own onboarding flag" ON public.users;
CREATE POLICY "Users can update own onboarding flag"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policies: public.applicant_profiles (Strict owner + role='applicant' check; companies cannot read)
DROP POLICY IF EXISTS "Applicants can read own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can read own profile"
  ON public.applicant_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND public.current_user_role() = 'applicant');

DROP POLICY IF EXISTS "Applicants can insert own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can insert own profile"
  ON public.applicant_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'applicant');

DROP POLICY IF EXISTS "Applicants can update own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can update own profile"
  ON public.applicant_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.current_user_role() = 'applicant')
  WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'applicant');

-- Policies: public.applicant_skills
DROP POLICY IF EXISTS "Applicants manage own skills" ON public.applicant_skills;
CREATE POLICY "Applicants manage own skills"
  ON public.applicant_skills
  FOR ALL
  TO authenticated
  USING (public.owns_applicant_profile(applicant_id))
  WITH CHECK (public.owns_applicant_profile(applicant_id));

-- Policies: public.applicant_projects
DROP POLICY IF EXISTS "Applicants manage own projects" ON public.applicant_projects;
CREATE POLICY "Applicants manage own projects"
  ON public.applicant_projects
  FOR ALL
  TO authenticated
  USING (public.owns_applicant_profile(applicant_id))
  WITH CHECK (public.owns_applicant_profile(applicant_id));

-- Policies: public.applicant_resumes
DROP POLICY IF EXISTS "Applicants manage own resumes" ON public.applicant_resumes;
CREATE POLICY "Applicants manage own resumes"
  ON public.applicant_resumes
  FOR ALL
  TO authenticated
  USING (public.owns_applicant_profile(applicant_id))
  WITH CHECK (public.owns_applicant_profile(applicant_id));

-- Policies: public.companies
DROP POLICY IF EXISTS "Companies can read own profile" ON public.companies;
CREATE POLICY "Companies can read own profile"
  ON public.companies
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND public.current_user_role() = 'company');

DROP POLICY IF EXISTS "Companies can insert own profile" ON public.companies;
CREATE POLICY "Companies can insert own profile"
  ON public.companies
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'company');

DROP POLICY IF EXISTS "Companies can update own profile" ON public.companies;
CREATE POLICY "Companies can update own profile"
  ON public.companies
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.current_user_role() = 'company')
  WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'company');

-- Policies: public.company_documents
DROP POLICY IF EXISTS "Companies manage own documents" ON public.company_documents;
CREATE POLICY "Companies manage own documents"
  ON public.company_documents
  FOR ALL
  TO authenticated
  USING (public.owns_company(company_id))
  WITH CHECK (public.owns_company(company_id));

-- ============================================================================
-- 6. Private Storage Buckets & Object Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'applicant-resumes',
  'applicant-resumes',
  FALSE,
  5242880, -- 5 MB
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 5242880;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-documents',
  'company-documents',
  FALSE,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 10485760;

-- Storage RLS: applicant-resumes (Only owner with role='applicant' in folder <auth.uid()>/...)
DROP POLICY IF EXISTS "Applicants upload own resume objects" ON storage.objects;
CREATE POLICY "Applicants upload own resume objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'applicant-resumes'
    AND public.current_user_role() = 'applicant'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Applicants read own resume objects" ON storage.objects;
CREATE POLICY "Applicants read own resume objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'applicant-resumes'
    AND public.current_user_role() = 'applicant'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Applicants update own resume objects" ON storage.objects;
CREATE POLICY "Applicants update own resume objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'applicant-resumes'
    AND public.current_user_role() = 'applicant'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Applicants delete own resume objects" ON storage.objects;
CREATE POLICY "Applicants delete own resume objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'applicant-resumes'
    AND public.current_user_role() = 'applicant'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- Storage RLS: company-documents (Only owner with role='company' in folder <auth.uid()>/...)
DROP POLICY IF EXISTS "Companies upload own document objects" ON storage.objects;
CREATE POLICY "Companies upload own document objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'company-documents'
    AND public.current_user_role() = 'company'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Companies read own document objects" ON storage.objects;
CREATE POLICY "Companies read own document objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'company-documents'
    AND public.current_user_role() = 'company'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Companies update own document objects" ON storage.objects;
CREATE POLICY "Companies update own document objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'company-documents'
    AND public.current_user_role() = 'company'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Companies delete own document objects" ON storage.objects;
CREATE POLICY "Companies delete own document objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'company-documents'
    AND public.current_user_role() = 'company'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
