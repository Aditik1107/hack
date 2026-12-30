-- ============================================================================
-- MeritIQ Migration 020: Company Profile Logo URL & Logo Storage Bucket
-- Adds logo_url to public.companies and creates a size-limited public-read
-- storage bucket ('company-logos') restricted to owning users for uploads.
-- ============================================================================

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-logos',
  'company-logos',
  TRUE,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Public read access for company logos'
  ) THEN
    CREATE POLICY "Public read access for company logos"
      ON storage.objects FOR SELECT TO public
      USING (bucket_id = 'company-logos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Companies upload own logo images'
  ) THEN
    CREATE POLICY "Companies upload own logo images"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'company-logos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Companies update own logo images'
  ) THEN
    CREATE POLICY "Companies update own logo images"
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'company-logos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Companies delete own logo images'
  ) THEN
    CREATE POLICY "Companies delete own logo images"
      ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'company-logos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END
$$;
