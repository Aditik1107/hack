-- ============================================================================
-- MeritIQ — Complete Week 2 Supabase Database Foundation Migration
-- File: supabase/migrations/002_meritiq_database_foundation.sql
-- ============================================================================
-- Safe, non-destructive, idempotent migration:
--   * Does NOT drop existing tables, data, triggers, or policies.
--   * Creates all 7 required tables (+ server-managed users role table).
--   * Configures strict Row Level Security (RLS) on every table.
--   * Configures private Storage buckets ('applicant-resumes', 'company-documents')
--     and owner-scoped storage object policies.
--   * Keeps column compatibility with existing Week 2 React + TypeScript services.
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Shared Timestamp Trigger Function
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
-- 3. Core Account & Profile Tables
-- ============================================================================

-- Trusted server-managed account table (role cannot be mutated by clients)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('applicant', 'company')),
  email TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (account_status IN ('active', 'pending_verification', 'suspended')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users(lower(email));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_users_updated_at' AND tgrelid = 'public.users'::regclass
  ) THEN
    CREATE TRIGGER trg_users_updated_at
      BEFORE UPDATE ON public.users
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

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
      RAISE EXCEPTION 'Account role cannot be modified by client requests';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Account status cannot be modified directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_users_immutable' AND tgrelid = 'public.users'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_users_immutable
      BEFORE UPDATE ON public.users
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_users_immutable_fields();
  END IF;
END
$$;

-- A. public.profiles (Common user information referencing auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_profiles_updated_at' AND tgrelid = 'public.profiles'::regclass
  ) THEN
    CREATE TRIGGER trg_profiles_updated_at
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- B. public.applicant_profiles
CREATE TABLE IF NOT EXISTS public.applicant_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  date_of_birth DATE NULL,
  location TEXT NOT NULL DEFAULT '',
  current_location TEXT NOT NULL DEFAULT '',
  education TEXT NOT NULL DEFAULT '',
  education_level TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  college_name TEXT NOT NULL DEFAULT '',
  graduation_year INTEGER NULL
    CHECK (graduation_year IS NULL OR (graduation_year >= 1970 AND graduation_year <= 2040)),
  cgpa NUMERIC(4, 2) NULL CHECK (cgpa IS NULL OR (cgpa >= 0 AND cgpa <= 10)),
  bio TEXT NOT NULL DEFAULT '',
  preferred_role TEXT NOT NULL DEFAULT '',
  preferred_job_roles TEXT[] NOT NULL DEFAULT '{}',
  experience_level TEXT NOT NULL DEFAULT '',
  profile_completion INTEGER NOT NULL DEFAULT 0
    CHECK (profile_completion >= 0 AND profile_completion <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safely ensure all columns exist if table was created by an earlier script
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE NULL;
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS current_location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS education TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS education_level TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS specialization TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS college_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS cgpa NUMERIC(4, 2) NULL;
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS preferred_role TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS preferred_job_roles TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.applicant_profiles ADD COLUMN IF NOT EXISTS experience_level TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_applicant_profiles_user_id ON public.applicant_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_applicant_profiles_preferred_role ON public.applicant_profiles(preferred_role);

CREATE OR REPLACE FUNCTION public.sync_applicant_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Cannot reassign applicant profile ownership';
  END IF;

  IF COALESCE(NULLIF(trim(NEW.location), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.current_location), ''), '') <> '' THEN
    NEW.location := NEW.current_location;
  ELSIF COALESCE(NULLIF(trim(NEW.current_location), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.location), ''), '') <> '' THEN
    NEW.current_location := NEW.location;
  END IF;

  IF COALESCE(NULLIF(trim(NEW.education), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.education_level), ''), '') <> '' THEN
    NEW.education := NEW.education_level;
  ELSIF COALESCE(NULLIF(trim(NEW.education_level), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.education), ''), '') <> '' THEN
    NEW.education_level := NEW.education;
  END IF;

  IF COALESCE(NULLIF(trim(NEW.preferred_role), ''), '') = '' AND array_length(NEW.preferred_job_roles, 1) >= 1 THEN
    NEW.preferred_role := NEW.preferred_job_roles[1];
  ELSIF (NEW.preferred_job_roles IS NULL OR COALESCE(array_length(NEW.preferred_job_roles, 1), 0) = 0)
    AND COALESCE(NULLIF(trim(NEW.preferred_role), ''), '') <> '' THEN
    NEW.preferred_job_roles := ARRAY[trim(NEW.preferred_role)];
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applicant_profiles_sync' AND tgrelid = 'public.applicant_profiles'::regclass
  ) THEN
    CREATE TRIGGER trg_applicant_profiles_sync
      BEFORE INSERT OR UPDATE ON public.applicant_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_applicant_profile_fields();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applicant_profiles_updated_at' AND tgrelid = 'public.applicant_profiles'::regclass
  ) THEN
    CREATE TRIGGER trg_applicant_profiles_updated_at
      BEFORE UPDATE ON public.applicant_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- C. public.applicant_skills
CREATE TABLE IF NOT EXISTS public.applicant_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL CHECK (char_length(trim(skill_name)) > 0),
  proficiency_level TEXT NOT NULL DEFAULT 'Intermediate'
    CHECK (proficiency_level IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
  years_of_experience NUMERIC(4, 1) NULL
    CHECK (years_of_experience IS NULL OR (years_of_experience >= 0 AND years_of_experience <= 50)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.applicant_skills ADD COLUMN IF NOT EXISTS years_of_experience NUMERIC(4, 1) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_applicant_skills_unique_name
  ON public.applicant_skills (applicant_id, lower(trim(skill_name)));
CREATE INDEX IF NOT EXISTS idx_applicant_skills_applicant_id
  ON public.applicant_skills (applicant_id);

-- D. public.applicant_projects
CREATE TABLE IF NOT EXISTS public.applicant_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  project_title TEXT NOT NULL CHECK (char_length(trim(project_title)) > 0),
  description TEXT NOT NULL DEFAULT '',
  project_description TEXT NOT NULL DEFAULT '',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  project_url TEXT NULL,
  github_url TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.applicant_projects ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_projects ADD COLUMN IF NOT EXISTS project_description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_projects ADD COLUMN IF NOT EXISTS github_url TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_applicant_projects_applicant_id
  ON public.applicant_projects (applicant_id);

CREATE OR REPLACE FUNCTION public.sync_applicant_project_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(NULLIF(trim(NEW.description), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.project_description), ''), '') <> '' THEN
    NEW.description := NEW.project_description;
  ELSIF COALESCE(NULLIF(trim(NEW.project_description), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.description), ''), '') <> '' THEN
    NEW.project_description := NEW.description;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applicant_projects_sync' AND tgrelid = 'public.applicant_projects'::regclass
  ) THEN
    CREATE TRIGGER trg_applicant_projects_sync
      BEFORE INSERT OR UPDATE ON public.applicant_projects
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_applicant_project_fields();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applicant_projects_updated_at' AND tgrelid = 'public.applicant_projects'::regclass
  ) THEN
    CREATE TRIGGER trg_applicant_projects_updated_at
      BEFORE UPDATE ON public.applicant_projects
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- E. public.applicant_resumes
CREATE TABLE IF NOT EXISTS public.applicant_resumes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES public.applicant_profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL UNIQUE,
  file_type TEXT NOT NULL DEFAULT '',
  storage_path TEXT NULL UNIQUE,
  original_filename TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT NULL CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS file_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS file_path TEXT NULL;
ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS file_type TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS storage_path TEXT NULL;
ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS original_filename TEXT NOT NULL DEFAULT '';
ALTER TABLE public.applicant_resumes ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT NULL;

CREATE INDEX IF NOT EXISTS idx_applicant_resumes_applicant_id
  ON public.applicant_resumes (applicant_id);

CREATE OR REPLACE FUNCTION public.sync_applicant_resume_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(NULLIF(trim(NEW.file_name), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.original_filename), ''), '') <> '' THEN
    NEW.file_name := NEW.original_filename;
  ELSIF COALESCE(NULLIF(trim(NEW.original_filename), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.file_name), ''), '') <> '' THEN
    NEW.original_filename := NEW.file_name;
  END IF;

  IF COALESCE(NULLIF(trim(NEW.file_path), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.storage_path), ''), '') <> '' THEN
    NEW.file_path := NEW.storage_path;
  ELSIF COALESCE(NULLIF(trim(NEW.storage_path), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.file_path), ''), '') <> '' THEN
    NEW.storage_path := NEW.file_path;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_applicant_resumes_sync' AND tgrelid = 'public.applicant_resumes'::regclass
  ) THEN
    CREATE TRIGGER trg_applicant_resumes_sync
      BEFORE INSERT OR UPDATE ON public.applicant_resumes
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_applicant_resume_fields();
  END IF;
END
$$;

-- F. public.companies
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  company_website TEXT NOT NULL DEFAULT '',
  company_description TEXT NOT NULL DEFAULT '',
  company_size TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  recruiter_name TEXT NOT NULL DEFAULT '',
  recruiter_designation TEXT NOT NULL DEFAULT '',
  official_email TEXT NOT NULL DEFAULT '',
  contact_number TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'under_review', 'verified', 'rejected')),
  profile_completion INTEGER NOT NULL DEFAULT 0
    CHECK (profile_completion >= 0 AND profile_completion <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS recruiter_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS recruiter_designation TEXT NOT NULL DEFAULT '';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS official_email TEXT NOT NULL DEFAULT '';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS contact_number TEXT NOT NULL DEFAULT '';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS profile_completion INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_companies_user_id ON public.companies(user_id);
CREATE INDEX IF NOT EXISTS idx_companies_verification_status ON public.companies(verification_status);

CREATE OR REPLACE FUNCTION public.guard_companies_immutable_fields()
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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_companies_updated_at' AND tgrelid = 'public.companies'::regclass
  ) THEN
    CREATE TRIGGER trg_companies_updated_at
      BEFORE UPDATE ON public.companies
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_guard_companies_immutable' AND tgrelid = 'public.companies'::regclass
  ) THEN
    CREATE TRIGGER trg_guard_companies_immutable
      BEFORE UPDATE ON public.companies
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_companies_immutable_fields();
  END IF;
END
$$;

-- G. public.company_documents
CREATE TABLE IF NOT EXISTS public.company_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL UNIQUE,
  document_type TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  storage_path TEXT NULL UNIQUE,
  original_filename TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT NULL CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'rejected')),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS document_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS file_path TEXT NULL;
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS storage_path TEXT NULL;
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS original_filename TEXT NOT NULL DEFAULT '';
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT NULL;
ALTER TABLE public.company_documents ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'pending';

CREATE INDEX IF NOT EXISTS idx_company_documents_company_id
  ON public.company_documents(company_id);

CREATE OR REPLACE FUNCTION public.sync_and_guard_company_documents()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND TG_OP = 'UPDATE' THEN
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
      OR NEW.review_status IS DISTINCT FROM OLD.review_status THEN
      RAISE EXCEPTION 'Document verification status cannot be modified by client requests';
    END IF;
  END IF;

  IF COALESCE(NULLIF(trim(NEW.document_name), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.original_filename), ''), '') <> '' THEN
    NEW.document_name := NEW.original_filename;
  ELSIF COALESCE(NULLIF(trim(NEW.original_filename), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.document_name), ''), '') <> '' THEN
    NEW.original_filename := NEW.document_name;
  END IF;

  IF COALESCE(NULLIF(trim(NEW.file_path), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.storage_path), ''), '') <> '' THEN
    NEW.file_path := NEW.storage_path;
  ELSIF COALESCE(NULLIF(trim(NEW.storage_path), ''), '') = '' AND COALESCE(NULLIF(trim(NEW.file_path), ''), '') <> '' THEN
    NEW.storage_path := NEW.file_path;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'pending';
    NEW.review_status := 'pending';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_company_documents_sync_guard' AND tgrelid = 'public.company_documents'::regclass
  ) THEN
    CREATE TRIGGER trg_company_documents_sync_guard
      BEFORE INSERT OR UPDATE ON public.company_documents
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_and_guard_company_documents();
  END IF;
END
$$;

-- ============================================================================
-- 4. Trusted Server-Side Account Provisioning (auth.users -> profiles & users)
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
  display_name TEXT;
BEGIN
  -- Trusted role assignment: only 'applicant' or 'company' is allowed on signup
  raw_role := COALESCE(NEW.raw_user_meta_data->>'intended_role', NEW.raw_user_meta_data->>'role', 'applicant');
  IF raw_role = 'company' THEN
    assigned_role := 'company';
  ELSE
    assigned_role := 'applicant';
  END IF;

  display_name := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'recruiter_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'company_name', '')), ''),
    ''
  );

  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, display_name)
  ON CONFLICT (id) DO NOTHING;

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
      location,
      current_location,
      education,
      education_level,
      degree,
      specialization,
      college_name,
      bio,
      preferred_role,
      preferred_job_roles
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'phone_number', NEW.raw_user_meta_data->>'phone', ''),
      COALESCE(NEW.raw_user_meta_data->>'current_location', NEW.raw_user_meta_data->>'location', ''),
      COALESCE(NEW.raw_user_meta_data->>'current_location', NEW.raw_user_meta_data->>'location', ''),
      COALESCE(NEW.raw_user_meta_data->>'education_level', NEW.raw_user_meta_data->>'education', ''),
      COALESCE(NEW.raw_user_meta_data->>'education_level', NEW.raw_user_meta_data->>'education', ''),
      COALESCE(NEW.raw_user_meta_data->>'degree', ''),
      COALESCE(NEW.raw_user_meta_data->>'specialization', ''),
      COALESCE(NEW.raw_user_meta_data->>'college_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'bio', ''),
      COALESCE(preferred_roles[1], ''),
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
      company_size,
      location,
      recruiter_name,
      recruiter_designation,
      official_email,
      contact_number,
      verification_status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'industry', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_website', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_description', ''),
      COALESCE(NEW.raw_user_meta_data->>'company_size', ''),
      COALESCE(NEW.raw_user_meta_data->>'location', ''),
      COALESCE(NEW.raw_user_meta_data->>'recruiter_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'recruiter_designation', ''),
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'contact_number', ''),
      'pending'
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'on_auth_user_created' AND tgrelid = 'auth.users'::regclass
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_auth_user();
  END IF;
END
$$;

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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'on_auth_user_verified' AND tgrelid = 'auth.users'::regclass
  ) THEN
    CREATE TRIGGER on_auth_user_verified
      AFTER UPDATE OF email_confirmed_at ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_auth_user_verified();
  END IF;
END
$$;

-- ============================================================================
-- 5. Security Helper Functions & Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applicant_resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_documents ENABLE ROW LEVEL SECURITY;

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

-- Non-destructive policy creation helper blocks (no DROP POLICY statements)
DO $$
BEGIN
  -- public.users
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'Users can view own account'
  ) THEN
    CREATE POLICY "Users can view own account"
      ON public.users FOR SELECT TO authenticated
      USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'Users can update own onboarding flag'
  ) THEN
    CREATE POLICY "Users can update own onboarding flag"
      ON public.users FOR UPDATE TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;

  -- public.profiles
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can view own profile'
  ) THEN
    CREATE POLICY "Users can view own profile"
      ON public.profiles FOR SELECT TO authenticated
      USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can insert own profile'
  ) THEN
    CREATE POLICY "Users can insert own profile"
      ON public.profiles FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can update own profile'
  ) THEN
    CREATE POLICY "Users can update own profile"
      ON public.profiles FOR UPDATE TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;

  -- public.applicant_profiles (isolated to owner + role='applicant'; never readable by companies)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_profiles' AND policyname = 'Applicants can read own profile'
  ) THEN
    CREATE POLICY "Applicants can read own profile"
      ON public.applicant_profiles FOR SELECT TO authenticated
      USING (auth.uid() = user_id AND public.current_user_role() = 'applicant');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_profiles' AND policyname = 'Applicants can insert own profile'
  ) THEN
    CREATE POLICY "Applicants can insert own profile"
      ON public.applicant_profiles FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'applicant');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_profiles' AND policyname = 'Applicants can update own profile'
  ) THEN
    CREATE POLICY "Applicants can update own profile"
      ON public.applicant_profiles FOR UPDATE TO authenticated
      USING (auth.uid() = user_id AND public.current_user_role() = 'applicant')
      WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'applicant');
  END IF;

  -- public.applicant_skills
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_skills' AND policyname = 'Applicants manage own skills'
  ) THEN
    CREATE POLICY "Applicants manage own skills"
      ON public.applicant_skills FOR ALL TO authenticated
      USING (public.owns_applicant_profile(applicant_id))
      WITH CHECK (public.owns_applicant_profile(applicant_id));
  END IF;

  -- public.applicant_projects
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_projects' AND policyname = 'Applicants manage own projects'
  ) THEN
    CREATE POLICY "Applicants manage own projects"
      ON public.applicant_projects FOR ALL TO authenticated
      USING (public.owns_applicant_profile(applicant_id))
      WITH CHECK (public.owns_applicant_profile(applicant_id));
  END IF;

  -- public.applicant_resumes
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'applicant_resumes' AND policyname = 'Applicants manage own resumes'
  ) THEN
    CREATE POLICY "Applicants manage own resumes"
      ON public.applicant_resumes FOR ALL TO authenticated
      USING (public.owns_applicant_profile(applicant_id))
      WITH CHECK (public.owns_applicant_profile(applicant_id));
  END IF;

  -- public.companies (isolated to owner + role='company')
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'companies' AND policyname = 'Companies can read own profile'
  ) THEN
    CREATE POLICY "Companies can read own profile"
      ON public.companies FOR SELECT TO authenticated
      USING (auth.uid() = user_id AND public.current_user_role() = 'company');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'companies' AND policyname = 'Companies can insert own profile'
  ) THEN
    CREATE POLICY "Companies can insert own profile"
      ON public.companies FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'company');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'companies' AND policyname = 'Companies can update own profile'
  ) THEN
    CREATE POLICY "Companies can update own profile"
      ON public.companies FOR UPDATE TO authenticated
      USING (auth.uid() = user_id AND public.current_user_role() = 'company')
      WITH CHECK (auth.uid() = user_id AND public.current_user_role() = 'company');
  END IF;

  -- public.company_documents
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'company_documents' AND policyname = 'Companies manage own documents'
  ) THEN
    CREATE POLICY "Companies manage own documents"
      ON public.company_documents FOR ALL TO authenticated
      USING (public.owns_company(company_id))
      WITH CHECK (public.owns_company(company_id));
  END IF;
END
$$;

-- Least-privilege table & helper grants for authenticated users (RLS still enforces row ownership)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.applicant_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.applicant_skills TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.applicant_projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.applicant_resumes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.companies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_documents TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.owns_applicant_profile(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owns_company(UUID) TO authenticated;

-- ============================================================================
-- 6. Private Storage Buckets & Owner-Only Object Policies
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

DO $$
BEGIN
  -- Storage RLS: applicant-resumes
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants upload own resume objects'
  ) THEN
    CREATE POLICY "Applicants upload own resume objects"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'applicant-resumes'
        AND public.current_user_role() = 'applicant'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants read own resume objects'
  ) THEN
    CREATE POLICY "Applicants read own resume objects"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'applicant-resumes'
        AND public.current_user_role() = 'applicant'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants update own resume objects'
  ) THEN
    CREATE POLICY "Applicants update own resume objects"
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'applicant-resumes'
        AND public.current_user_role() = 'applicant'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Applicants delete own resume objects'
  ) THEN
    CREATE POLICY "Applicants delete own resume objects"
      ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'applicant-resumes'
        AND public.current_user_role() = 'applicant'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  -- Storage RLS: company-documents
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies upload own document objects'
  ) THEN
    CREATE POLICY "Companies upload own document objects"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'company-documents'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies read own document objects'
  ) THEN
    CREATE POLICY "Companies read own document objects"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'company-documents'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies update own document objects'
  ) THEN
    CREATE POLICY "Companies update own document objects"
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'company-documents'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Companies delete own document objects'
  ) THEN
    CREATE POLICY "Companies delete own document objects"
      ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'company-documents'
        AND public.current_user_role() = 'company'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
      );
  END IF;
END
$$;
