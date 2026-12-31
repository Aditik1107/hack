-- ============================================================================
-- MeritIQ Migration 023: Auto-Syndication to Social Channels & Public Job Links
-- 1. company_social_connections: per-company social auto-post preferences & webhook
-- 2. campaign_social_posts: per-campaign dispatch records across LinkedIn, X,
--    WhatsApp, Telegram, and Instagram
-- 3. Public read RLS on published hiring_campaigns + their campaign_skills so
--    candidates clicking a social job post (/jobs/:campaignId) see the role
--    without exposing drafts, company PII, or candidate data.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.company_social_connections (
  company_id UUID PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  auto_post_on_publish BOOLEAN NOT NULL DEFAULT TRUE,
  enabled_platforms TEXT[] NOT NULL DEFAULT ARRAY['linkedin', 'x', 'whatsapp', 'telegram', 'instagram'],
  webhook_url TEXT NOT NULL DEFAULT '',
  default_hashtags TEXT[] NOT NULL DEFAULT ARRAY['MeritIQ', 'BlindHiring', 'SkillFirstHiring', 'NowHiring'],
  include_blind_badge BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campaign_social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.hiring_campaigns(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('linkedin', 'x', 'whatsapp', 'telegram', 'instagram')),
  status TEXT NOT NULL CHECK (status IN ('auto_dispatched', 'webhook_delivered', 'ready_to_share', 'failed')) DEFAULT 'auto_dispatched',
  dispatch_mode TEXT NOT NULL CHECK (dispatch_mode IN ('webhook_auto', 'meritiq_syndication', 'manual_share')) DEFAULT 'meritiq_syndication',
  post_caption TEXT NOT NULL DEFAULT '',
  share_url TEXT NOT NULL DEFAULT '',
  target_job_url TEXT NOT NULL DEFAULT '',
  external_post_id TEXT,
  response_summary TEXT NOT NULL DEFAULT '',
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, platform)
);

CREATE INDEX IF NOT EXISTS idx_campaign_social_posts_company_posted
  ON public.campaign_social_posts (company_id, posted_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_social_posts_campaign
  ON public.campaign_social_posts (campaign_id);

ALTER TABLE public.company_social_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_social_posts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'company_social_connections'
      AND policyname = 'Companies manage own social connections'
  ) THEN
    CREATE POLICY "Companies manage own social connections"
      ON public.company_social_connections
      FOR ALL TO authenticated
      USING (public.owns_company(company_id))
      WITH CHECK (public.owns_company(company_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_social_posts'
      AND policyname = 'Companies manage own campaign social posts'
  ) THEN
    CREATE POLICY "Companies manage own campaign social posts"
      ON public.campaign_social_posts
      FOR ALL TO authenticated
      USING (public.owns_company(company_id))
      WITH CHECK (public.owns_company(company_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hiring_campaigns'
      AND policyname = 'Public read published campaigns for social links'
  ) THEN
    CREATE POLICY "Public read published campaigns for social links"
      ON public.hiring_campaigns
      FOR SELECT TO anon
      USING (status = 'published');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_skills'
      AND policyname = 'Public read skills for published campaigns'
  ) THEN
    CREATE POLICY "Public read skills for published campaigns"
      ON public.campaign_skills
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1
          FROM public.hiring_campaigns hc
          WHERE hc.id = campaign_skills.campaign_id
            AND hc.status = 'published'
        )
      );
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_social_connections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_social_posts TO authenticated;
GRANT SELECT ON public.hiring_campaigns TO anon;
GRANT SELECT ON public.campaign_skills TO anon;
