import type { CampaignSkill, HiringCampaign } from './campaign';

export type SocialPlatform = 'linkedin' | 'x' | 'whatsapp' | 'telegram' | 'instagram';

export type SocialPostStatus =
  | 'auto_dispatched'
  | 'webhook_delivered'
  | 'ready_to_share'
  | 'failed';

export type SocialDispatchMode =
  | 'webhook_auto'
  | 'meritiq_syndication'
  | 'manual_share';

export interface CompanySocialSettings {
  company_id: string;
  auto_post_on_publish: boolean;
  enabled_platforms: SocialPlatform[];
  webhook_url: string;
  default_hashtags: string[];
  include_blind_badge: boolean;
  updated_at?: string;
}

export interface CampaignSocialPost {
  id: string;
  campaign_id: string;
  company_id: string;
  platform: SocialPlatform;
  status: SocialPostStatus;
  dispatch_mode: SocialDispatchMode;
  post_caption: string;
  share_url: string;
  target_job_url: string;
  external_post_id: string | null;
  response_summary: string;
  posted_at: string;
  updated_at?: string;
}

export interface SocialPlatformMeta {
  id: SocialPlatform;
  name: string;
  shortLabel: string;
  audienceHint: string;
  supportsDirectWebIntent: boolean;
  supportsPosterDownload: boolean;
  maxChars?: number;
}

export interface PublicJobPosting {
  campaign: HiringCampaign;
  skills: CampaignSkill[];
}
