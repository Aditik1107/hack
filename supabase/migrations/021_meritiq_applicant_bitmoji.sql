-- ============================================================================
-- MeritIQ Migration 021: Applicant Profile Bitmoji / Avatar URL
-- Adds avatar_url to public.applicant_profiles so applicants can customize
-- an illustrated Bitmoji avatar displayed across their workspace.
-- ============================================================================

ALTER TABLE public.applicant_profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';
