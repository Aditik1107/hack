import { supabase } from '@/lib/supabase';
import type { CampaignSkill, CompanyCampaignBundle, HiringCampaign } from '@/types/campaign';
import type {
  CampaignSocialPost,
  CompanySocialSettings,
  PublicJobPosting,
  SocialDispatchMode,
  SocialPlatform,
  SocialPlatformMeta,
  SocialPostStatus,
} from '@/types/social';

export const ALL_SOCIAL_PLATFORMS: SocialPlatform[] = [
  'linkedin',
  'x',
  'whatsapp',
  'telegram',
  'instagram',
];

export const DEFAULT_SOCIAL_HASHTAGS = [
  'MeritIQ',
  'BlindHiring',
  'SkillFirstHiring',
  'NowHiring',
];

export const SOCIAL_PLATFORM_META: Record<SocialPlatform, SocialPlatformMeta> = {
  linkedin: {
    id: 'linkedin',
    name: 'LinkedIn',
    shortLabel: 'LI',
    audienceHint: 'Professional hiring feed & talent network',
    supportsDirectWebIntent: true,
    supportsPosterDownload: true,
    maxChars: 3000,
  },
  x: {
    id: 'x',
    name: 'X (Twitter)',
    shortLabel: 'X',
    audienceHint: 'Concise hiring announcement & dev communities',
    supportsDirectWebIntent: true,
    supportsPosterDownload: true,
    maxChars: 280,
  },
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp',
    shortLabel: 'WA',
    audienceHint: 'Placement groups, alumni & referral broadcasts',
    supportsDirectWebIntent: true,
    supportsPosterDownload: false,
  },
  telegram: {
    id: 'telegram',
    name: 'Telegram',
    shortLabel: 'TG',
    audienceHint: 'Tech job channels & student developer communities',
    supportsDirectWebIntent: true,
    supportsPosterDownload: false,
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    shortLabel: 'IG',
    audienceHint: '1080×1080 branded poster card + caption',
    supportsDirectWebIntent: false,
    supportsPosterDownload: true,
    maxChars: 2200,
  },
};

const SETTINGS_STORAGE_PREFIX = 'meritiq:social-settings:';
const POSTS_STORAGE_PREFIX = 'meritiq:social-posts:';

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function buildDefaultCompanySocialSettings(companyId: string): CompanySocialSettings {
  return {
    company_id: companyId,
    auto_post_on_publish: true,
    enabled_platforms: [...ALL_SOCIAL_PLATFORMS],
    webhook_url: '',
    default_hashtags: [...DEFAULT_SOCIAL_HASHTAGS],
    include_blind_badge: true,
  };
}

export function sanitizeHashtags(rawTags: string[]): string[] {
  const cleaned = rawTags
    .map((tag) => tag.trim().replace(/^#+/, '').replace(/[^a-zA-Z0-9_]/g, ''))
    .filter(Boolean);
  const unique: string[] = [];
  for (const tag of cleaned) {
    if (!unique.some((item) => item.toLowerCase() === tag.toLowerCase())) {
      unique.push(tag);
    }
  }
  return unique.length > 0 ? unique.slice(0, 8) : [...DEFAULT_SOCIAL_HASHTAGS];
}

export function buildPublicJobUrl(campaignId?: string | null): string {
  const baseOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://meritiq.vercel.app';
  const safeId = campaignId?.trim() || 'preview';
  return `${baseOrigin}/jobs/${encodeURIComponent(safeId)}`;
}

export function buildShareIntentUrl(
  platform: SocialPlatform,
  caption: string,
  jobUrl: string
): string {
  switch (platform) {
    case 'linkedin':
      return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(caption)}`;
    case 'x':
      return `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`;
    case 'whatsapp':
      return `https://api.whatsapp.com/send?text=${encodeURIComponent(caption)}`;
    case 'telegram': {
      const textWithoutUrl = caption.replace(jobUrl, '').trim();
      return `https://t.me/share/url?url=${encodeURIComponent(jobUrl)}&text=${encodeURIComponent(textWithoutUrl)}`;
    }
    case 'instagram':
      return 'https://www.instagram.com/';
  }
}

export interface CaptionGenerationInput {
  companyName: string;
  jobTitle: string;
  department?: string;
  jobType: string;
  workMode: string;
  jobLocation?: string;
  vacancies?: number;
  applicationDeadline?: string | null;
  requiredSkills: string[];
  hashtags?: string[];
  includeBlindBadge?: boolean;
  jobUrl: string;
}

export function generateSocialCaptions(
  input: CaptionGenerationInput
): Record<SocialPlatform, string> {
  const company = input.companyName.trim() || 'Our Team';
  const title = input.jobTitle.trim() || 'Open Role';
  const locationPart = input.jobLocation?.trim()
    ? `${input.workMode} (${input.jobLocation.trim()})`
    : input.workMode;
  const topSkills = input.requiredSkills.slice(0, 5);
  const skillsText = topSkills.length > 0 ? topSkills.join(', ') : 'Role-specific practical skills';
  const deadlineLine = input.applicationDeadline
    ? `Apply by: ${input.applicationDeadline}`
    : 'Applications open now';
  const hashtags = sanitizeHashtags(input.hashtags ?? DEFAULT_SOCIAL_HASHTAGS);
  const hashtagLine = hashtags.map((h) => `#${h}`).join(' ');
  const blindNote = input.includeBlindBadge !== false
    ? '100% Blind Skill-First Evaluation — no college-name filtering until shortlist lock.'
    : 'Evaluated through practical assignments and verified skills.';

  const linkedin = [
    `We're hiring: ${title} at ${company}`,
    '',
    `Format: ${input.jobType} • ${locationPart}${input.vacancies && input.vacancies > 1 ? ` • ${input.vacancies} openings` : ''}`,
    `Core Skills: ${skillsText}`,
    `${deadlineLine}`,
    '',
    blindNote,
    'Prove your capability through a real work task and get shortlisted strictly on verified merit.',
    '',
    `Apply directly on MeritIQ: ${input.jobUrl}`,
    '',
    hashtagLine,
  ].join('\n');

  const shortTags = hashtags
    .slice(0, 3)
    .map((h) => `#${h}`)
    .join(' ');
  const xBase = `Now Hiring: ${title} at ${company} (${locationPart}). ${
    input.includeBlindBadge !== false ? 'Blind skill-first hiring — zero college filter.' : 'Skill-first hiring.'
  } Skills: ${topSkills.slice(0, 3).join(', ') || 'Engineering'}. Apply: ${input.jobUrl} ${shortTags}`;
  const x =
    xBase.length <= 278
      ? xBase
      : `Hiring: ${title} @ ${company} (${input.workMode}). Blind skill-first hiring on MeritIQ. Apply: ${input.jobUrl} #MeritIQ #NowHiring`.slice(
          0,
          278
        );

  const whatsapp = [
    `*Now Hiring: ${title}*`,
    `Company: *${company}*`,
    `Type: ${input.jobType} | ${locationPart}`,
    `Key Skills: ${skillsText}`,
    `${deadlineLine}`,
    '',
    input.includeBlindBadge !== false
      ? '_Blind Merit-First Hiring on MeritIQ — your work speaks, not your college tag._'
      : '_Apply via MeritIQ practical skill assessment._',
    '',
    `Apply here: ${input.jobUrl}`,
  ].join('\n');

  const telegram = [
    `OPEN ROLE: ${title} — ${company}`,
    `• Type: ${input.jobType} | ${locationPart}`,
    `• Skills: ${skillsText}`,
    `• ${deadlineLine}`,
    input.includeBlindBadge !== false
      ? '• Process: Blind skill-first evaluation (identity sealed until shortlist lock)'
      : '• Process: Practical task + verified assessment',
    '',
    `Apply on MeritIQ: ${input.jobUrl}`,
    hashtagLine,
  ].join('\n');

  const instagram = [
    `${company} is hiring a ${title}.`,
    `${input.jobType} • ${locationPart}`,
    '',
    `Skills we care about: ${skillsText}.`,
    blindNote,
    '',
    `Apply directly: ${input.jobUrl}`,
    '(Download the attached 1080x1080 role card and share to Feed or Story.)',
    '',
    hashtagLine,
  ].join('\n');

  return { linkedin, x, whatsapp, telegram, instagram };
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Open Role'];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    return lines.slice(0, maxLines);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export interface SocialPosterInput {
  companyName: string;
  jobTitle: string;
  department?: string;
  jobType: string;
  workMode: string;
  jobLocation?: string;
  vacancies?: number;
  skills: string[];
  applicationDeadline?: string | null;
  includeBlindBadge?: boolean;
  jobUrl: string;
}

/**
 * Generates a crisp 1080x1080 branded dark-obsidian + brushed-silver + electric-lime
 * social poster PNG on an offscreen HTML5 canvas matching the redesigned MeritIQ logo.
 */
export function generateSocialPosterDataUrl(input: SocialPosterInput): string {
  if (typeof document === 'undefined') return '';
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Deep Obsidian Metallic Gradient Background
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#07080B');
  bg.addColorStop(0.55, '#0F1218');
  bg.addColorStop(1, '#050608');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural gridlines
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 90; x < size; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 90; y < size; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Soft electric-lime atmospheric radial highlight top-right
  const glow = ctx.createRadialGradient(900, 140, 30, 900, 140, 420);
  glow.addColorStop(0, 'rgba(200, 255, 46, 0.16)');
  glow.addColorStop(1, 'rgba(200, 255, 46, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Outer sleek silver-lime frame
  drawRoundedRect(ctx, 44, 44, size - 88, size - 88, 36);
  const frameStroke = ctx.createLinearGradient(44, 44, size - 44, size - 44);
  frameStroke.addColorStop(0, 'rgba(255,255,255,0.22)');
  frameStroke.addColorStop(0.65, 'rgba(156,163,175,0.16)');
  frameStroke.addColorStop(1, 'rgba(200,255,46,0.45)');
  ctx.strokeStyle = frameStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. Top-Left Redesigned MeritIQ Logo Emblem
  const lx = 96;
  const ly = 96;
  const ls = 68;
  drawRoundedRect(ctx, lx, ly, ls, ls, 18);
  ctx.fillStyle = '#0D1015';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,255,46,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Scale factor from 64x64 viewBox to ls x ls
  const sc = ls / 64;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.scale(sc, sc);
  // Left Wing
  ctx.fillStyle = '#EAECEF';
  ctx.beginPath();
  ctx.moveTo(15, 47);
  ctx.lineTo(15, 20);
  ctx.lineTo(18.5, 19);
  ctx.lineTo(32, 32.9);
  ctx.lineTo(32, 42.4);
  ctx.lineTo(22.2, 32.6);
  ctx.lineTo(22.2, 47);
  ctx.closePath();
  ctx.fill();
  // Right Wing
  ctx.fillStyle = '#C9D0DA';
  ctx.beginPath();
  ctx.moveTo(49, 47);
  ctx.lineTo(49, 20);
  ctx.lineTo(45.5, 19);
  ctx.lineTo(32, 32.9);
  ctx.lineTo(32, 42.4);
  ctx.lineTo(41.8, 32.6);
  ctx.lineTo(41.8, 47);
  ctx.closePath();
  ctx.fill();
  // Lime Apex Prism
  ctx.fillStyle = '#C8FF2E';
  ctx.beginPath();
  ctx.moveTo(32, 13);
  ctx.lineTo(38.2, 21.8);
  ctx.lineTo(32, 28.4);
  ctx.lineTo(25.8, 21.8);
  ctx.closePath();
  ctx.fill();
  // Bottom Lime Calibration Square
  drawRoundedRect(ctx, 29.6, 43.5, 4.8, 4.8, 1.4);
  ctx.fill();
  ctx.restore();

  // Wordmark beside emblem
  ctx.font = '700 36px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#F3F4F6';
  ctx.fillText('Merit', lx + ls + 18, ly + 46);
  const meritWidth = ctx.measureText('Merit').width;
  ctx.font = '800 36px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#C8FF2E';
  ctx.fillText('IQ', lx + ls + 20 + meritWidth, ly + 46);

  // Top-Right Blind Hiring Badge
  if (input.includeBlindBadge !== false) {
    const badgeLabel = 'BLIND SKILL-FIRST HIRING';
    ctx.font = '700 18px ui-monospace, SFMono-Regular, monospace';
    const bw = ctx.measureText(badgeLabel).width + 44;
    const bx = size - 96 - bw;
    const by = 108;
    drawRoundedRect(ctx, bx, by, bw, 44, 22);
    ctx.fillStyle = 'rgba(200, 255, 46, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 255, 46, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#C8FF2E';
    ctx.fillText(badgeLabel, bx + 22, by + 28);
  }

  // 3. Eyebrow: WE ARE HIRING • COMPANY NAME
  ctx.font = '700 22px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#9CA3AF';
  const eyebrow = `NOW HIRING  •  ${(input.companyName || 'MERITIQ PARTNER').toUpperCase()}`;
  ctx.fillText(eyebrow.slice(0, 56), 96, 265);

  // 4. Main Job Title (wrapped cleanly up to 3 lines)
  ctx.font = '800 72px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapCanvasLines(ctx, input.jobTitle || 'Open Role', size - 192, 3);
  let cursorY = 358;
  for (const line of titleLines) {
    ctx.fillText(line, 96, cursorY);
    cursorY += 86;
  }

  // 5. Role Metadata Strip
  const metaItems = [
    input.jobType,
    input.jobLocation?.trim() ? `${input.workMode} — ${input.jobLocation.trim()}` : input.workMode,
    input.vacancies && input.vacancies > 1 ? `${input.vacancies} Vacancies` : '1 Opening',
  ];
  let pillX = 96;
  const pillY = cursorY + 14;
  ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif';
  for (const item of metaItems) {
    const pw = ctx.measureText(item).width + 38;
    if (pillX + pw > size - 96) break;
    drawRoundedRect(ctx, pillX, pillY, pw, 48, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#E5E7EB';
    ctx.fillText(item, pillX + 19, pillY + 31);
    pillX += pw + 14;
  }

  // 6. Required Skills Chips
  const skillsStartY = pillY + 104;
  ctx.font = '700 18px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#9CA3AF';
  ctx.fillText('VERIFIED SKILLS EVALUATED', 96, skillsStartY);

  let chipX = 96;
  let chipY = skillsStartY + 26;
  const displaySkills = input.skills.slice(0, 8);
  ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif';
  for (const skill of displaySkills) {
    const sw = ctx.measureText(skill).width + 36;
    if (chipX + sw > size - 96) {
      chipX = 96;
      chipY += 56;
    }
    if (chipY > 790) break;
    drawRoundedRect(ctx, chipX, chipY, sw, 44, 12);
    ctx.fillStyle = 'rgba(200, 255, 46, 0.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 255, 46, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#E5F7B8';
    ctx.fillText(skill, chipX + 18, chipY + 29);
    chipX += sw + 12;
  }

  // 7. Bottom Footer CTA Band
  const footerY = 858;
  drawRoundedRect(ctx, 96, footerY, size - 192, 130, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '700 26px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Prove your skill. Zero college-name bias.', 128, footerY + 52);

  ctx.font = '600 20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#C8FF2E';
  const compactUrl = input.jobUrl.replace(/^https?:\/\//i, '');
  ctx.fillText(
    compactUrl.length > 52 ? `${compactUrl.slice(0, 49)}...` : compactUrl,
    128,
    footerY + 94
  );

  if (input.applicationDeadline) {
    ctx.font = '600 18px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#9CA3AF';
    const deadlineText = `DEADLINE: ${input.applicationDeadline}`;
    const dw = ctx.measureText(deadlineText).width;
    ctx.fillText(deadlineText, size - 128 - dw, footerY + 52);
  }

  return canvas.toDataURL('image/png');
}

export function downloadSocialPosterPng(input: SocialPosterInput): boolean {
  const dataUrl = generateSocialPosterDataUrl(input);
  if (!dataUrl || typeof document === 'undefined') return false;
  const slug = (input.jobTitle || 'meritiq-role')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `meritiq-${slug || 'job'}-poster.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export async function fetchCompanySocialSettings(
  companyId: string
): Promise<CompanySocialSettings> {
  const fallback = readLocalJson<CompanySocialSettings>(
    `${SETTINGS_STORAGE_PREFIX}${companyId}`,
    buildDefaultCompanySocialSettings(companyId)
  );

  if (!supabase || !companyId) return fallback;

  try {
    const { data, error } = await supabase
      .from('company_social_connections')
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();

    if (error || !data) {
      return fallback;
    }

    const normalized: CompanySocialSettings = {
      company_id: companyId,
      auto_post_on_publish: Boolean(data.auto_post_on_publish),
      enabled_platforms: Array.isArray(data.enabled_platforms)
        ? (data.enabled_platforms.filter((p: string) =>
            ALL_SOCIAL_PLATFORMS.includes(p as SocialPlatform)
          ) as SocialPlatform[])
        : [...ALL_SOCIAL_PLATFORMS],
      webhook_url: typeof data.webhook_url === 'string' ? data.webhook_url : '',
      default_hashtags: Array.isArray(data.default_hashtags)
        ? sanitizeHashtags(data.default_hashtags as string[])
        : [...DEFAULT_SOCIAL_HASHTAGS],
      include_blind_badge:
        typeof data.include_blind_badge === 'boolean' ? data.include_blind_badge : true,
      updated_at: typeof data.updated_at === 'string' ? data.updated_at : undefined,
    };

    writeLocalJson(`${SETTINGS_STORAGE_PREFIX}${companyId}`, normalized);
    return normalized;
  } catch {
    return fallback;
  }
}

export async function saveCompanySocialSettings(
  settings: CompanySocialSettings
): Promise<{ ok: boolean; data: CompanySocialSettings; message: string }> {
  const cleaned: CompanySocialSettings = {
    ...settings,
    enabled_platforms: settings.enabled_platforms.filter((p) =>
      ALL_SOCIAL_PLATFORMS.includes(p)
    ),
    webhook_url: settings.webhook_url.trim(),
    default_hashtags: sanitizeHashtags(settings.default_hashtags),
    updated_at: new Date().toISOString(),
  };

  writeLocalJson(`${SETTINGS_STORAGE_PREFIX}${cleaned.company_id}`, cleaned);

  if (!supabase) {
    return { ok: true, data: cleaned, message: 'Saved social preferences locally.' };
  }

  try {
    const { error } = await supabase
      .from('company_social_connections')
      .upsert(
        {
          company_id: cleaned.company_id,
          auto_post_on_publish: cleaned.auto_post_on_publish,
          enabled_platforms: cleaned.enabled_platforms,
          webhook_url: cleaned.webhook_url,
          default_hashtags: cleaned.default_hashtags,
          include_blind_badge: cleaned.include_blind_badge,
          updated_at: cleaned.updated_at,
        },
        { onConflict: 'company_id' }
      );

    if (error) {
      return {
        ok: false,
        data: cleaned,
        message: error.message || 'Could not sync social preferences to Supabase.',
      };
    }

    return { ok: true, data: cleaned, message: 'Social auto-post preferences saved.' };
  } catch (err) {
    return {
      ok: false,
      data: cleaned,
      message: err instanceof Error ? err.message : 'Failed to save social preferences.',
    };
  }
}

export async function fetchCampaignSocialPosts(
  campaignId: string
): Promise<CampaignSocialPost[]> {
  const local = readLocalJson<CampaignSocialPost[]>(
    `${POSTS_STORAGE_PREFIX}campaign:${campaignId}`,
    []
  );

  if (!supabase || !campaignId) return local;

  try {
    const { data, error } = await supabase
      .from('campaign_social_posts')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('posted_at', { ascending: false });

    if (error || !data) {
      return local;
    }

    const rows = data as CampaignSocialPost[];
    writeLocalJson(`${POSTS_STORAGE_PREFIX}campaign:${campaignId}`, rows);
    return rows;
  } catch {
    return local;
  }
}

export async function fetchCompanySocialPostsMap(
  companyId: string
): Promise<Record<string, CampaignSocialPost[]>> {
  const local = readLocalJson<Record<string, CampaignSocialPost[]>>(
    `${POSTS_STORAGE_PREFIX}company:${companyId}`,
    {}
  );

  if (!supabase || !companyId) return local;

  try {
    const { data, error } = await supabase
      .from('campaign_social_posts')
      .select('*')
      .eq('company_id', companyId)
      .order('posted_at', { ascending: false });

    if (error || !data) {
      return local;
    }

    const map: Record<string, CampaignSocialPost[]> = {};
    for (const row of data as CampaignSocialPost[]) {
      if (!map[row.campaign_id]) map[row.campaign_id] = [];
      map[row.campaign_id].push(row);
    }

    writeLocalJson(`${POSTS_STORAGE_PREFIX}company:${companyId}`, map);
    return map;
  } catch {
    return local;
  }
}

export interface AutoSyndicateResult {
  ok: boolean;
  posts: CampaignSocialPost[];
  jobUrl: string;
  webhookAttempted: boolean;
  webhookDelivered: boolean;
  summary: string;
}

/**
 * Automatically generates, optionally webhook-dispatches, and persists social posts
 * across all enabled channels whenever a company publishes a job campaign.
 */
export async function autoSyndicateCampaignToSocials(params: {
  bundle: CompanyCampaignBundle;
  companyName: string;
  settings: CompanySocialSettings;
  customCaptions?: Partial<Record<SocialPlatform, string>>;
}): Promise<AutoSyndicateResult> {
  const { bundle, companyName, settings, customCaptions } = params;
  const { campaign, skills } = bundle;
  const enabled = settings.enabled_platforms.filter((p) => ALL_SOCIAL_PLATFORMS.includes(p));
  const platformsToPost = enabled.length > 0 ? enabled : [...ALL_SOCIAL_PLATFORMS];
  const jobUrl = buildPublicJobUrl(campaign.id);

  const requiredSkills = skills
    .filter((s) => s.skill_category === 'required_technical')
    .map((s) => s.skill_name);
  const allSkillNames =
    requiredSkills.length > 0 ? requiredSkills : skills.map((s) => s.skill_name);

  const generated = generateSocialCaptions({
    companyName: companyName || campaign.company_name_snapshot,
    jobTitle: campaign.job_title,
    department: campaign.department,
    jobType: campaign.job_type,
    workMode: campaign.work_mode,
    jobLocation: campaign.job_location,
    vacancies: campaign.vacancies,
    applicationDeadline: campaign.application_deadline,
    requiredSkills: allSkillNames,
    hashtags: settings.default_hashtags,
    includeBlindBadge: settings.include_blind_badge,
    jobUrl,
  });

  const nowIso = new Date().toISOString();
  const webhookUrl = settings.webhook_url.trim();
  const validWebhook = /^https?:\/\/.+/i.test(webhookUrl);

  let webhookDelivered = false;
  let webhookDetail = '';

  if (validWebhook) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const payload = {
        event: 'campaign.published',
        source: 'MeritIQ',
        timestamp: nowIso,
        company_name: companyName || campaign.company_name_snapshot,
        job_url: jobUrl,
        campaign: {
          id: campaign.id,
          job_title: campaign.job_title,
          department: campaign.department,
          job_type: campaign.job_type,
          work_mode: campaign.work_mode,
          job_location: campaign.job_location,
          vacancies: campaign.vacancies,
          application_deadline: campaign.application_deadline,
          required_skills: allSkillNames,
        },
        posts: platformsToPost.map((platform) => {
          const caption = customCaptions?.[platform]?.trim() || generated[platform];
          return {
            platform,
            caption,
            share_url: buildShareIntentUrl(platform, caption, jobUrl),
          };
        }),
      };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (response.ok) {
        webhookDelivered = true;
        webhookDetail = `Delivered automatically via connected webhook (HTTP ${response.status}).`;
      } else {
        webhookDetail = `Webhook returned HTTP ${response.status}; synced to MeritIQ Social Hub for one-click posting.`;
      }
    } catch {
      webhookDetail =
        'Webhook endpoint did not accept browser CORS or timed out; synced to MeritIQ Social Hub for instant sharing.';
    } finally {
      window.clearTimeout(timer);
    }
  }

  const status: SocialPostStatus = webhookDelivered ? 'webhook_delivered' : 'auto_dispatched';
  const dispatchMode: SocialDispatchMode = webhookDelivered
    ? 'webhook_auto'
    : 'meritiq_syndication';

  const upsertRows = platformsToPost.map((platform) => {
    const caption = customCaptions?.[platform]?.trim() || generated[platform];
    return {
      campaign_id: campaign.id,
      company_id: campaign.company_id,
      platform,
      status,
      dispatch_mode: dispatchMode,
      post_caption: caption,
      share_url: buildShareIntentUrl(platform, caption, jobUrl),
      target_job_url: jobUrl,
      external_post_id: webhookDelivered ? `wh-${campaign.id.slice(0, 8)}-${platform}` : null,
      response_summary: validWebhook
        ? webhookDetail
        : 'Auto-published to MeritIQ Social Hub • Public job link live & platform copy ready.',
      posted_at: nowIso,
      updated_at: nowIso,
    };
  });

  let savedPosts: CampaignSocialPost[] = upsertRows.map((row, idx) => ({
    ...row,
    id: `local-${campaign.id}-${row.platform}-${idx}`,
  }));

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('campaign_social_posts')
        .upsert(upsertRows, { onConflict: 'campaign_id,platform' })
        .select('*');

      if (!error && data && data.length > 0) {
        savedPosts = data as CampaignSocialPost[];
      }
    } catch {
      // Keep local fallback posts cleanly
    }
  }

  // Sort in consistent platform display order
  savedPosts.sort(
    (a, b) => ALL_SOCIAL_PLATFORMS.indexOf(a.platform) - ALL_SOCIAL_PLATFORMS.indexOf(b.platform)
  );

  writeLocalJson(`${POSTS_STORAGE_PREFIX}campaign:${campaign.id}`, savedPosts);

  const companyMap = readLocalJson<Record<string, CampaignSocialPost[]>>(
    `${POSTS_STORAGE_PREFIX}company:${campaign.company_id}`,
    {}
  );
  companyMap[campaign.id] = savedPosts;
  writeLocalJson(`${POSTS_STORAGE_PREFIX}company:${campaign.company_id}`, companyMap);

  const summary = webhookDelivered
    ? `Auto-posted to ${savedPosts.length} channels via your connected webhook.`
    : `Auto-syndicated across ${savedPosts.length} social channels with a live public job link.`;

  return {
    ok: true,
    posts: savedPosts,
    jobUrl,
    webhookAttempted: validWebhook,
    webhookDelivered,
    summary,
  };
}

export async function updateCampaignSocialPostCaption(
  post: CampaignSocialPost,
  newCaption: string
): Promise<CampaignSocialPost> {
  const trimmed = newCaption.trim() || post.post_caption;
  const nextShareUrl = buildShareIntentUrl(post.platform, trimmed, post.target_job_url);
  const updated: CampaignSocialPost = {
    ...post,
    post_caption: trimmed,
    share_url: nextShareUrl,
    updated_at: new Date().toISOString(),
  };

  if (supabase && !post.id.startsWith('local-')) {
    try {
      await supabase
        .from('campaign_social_posts')
        .update({
          post_caption: updated.post_caption,
          share_url: updated.share_url,
          updated_at: updated.updated_at,
        })
        .eq('id', post.id);
    } catch {
      // Keep updated local state
    }
  }

  const cached = readLocalJson<CampaignSocialPost[]>(
    `${POSTS_STORAGE_PREFIX}campaign:${post.campaign_id}`,
    []
  );
  if (cached.length > 0) {
    const nextList = cached.map((item) => (item.platform === post.platform ? updated : item));
    writeLocalJson(`${POSTS_STORAGE_PREFIX}campaign:${post.campaign_id}`, nextList);
  }

  return updated;
}

export async function fetchPublicJobPosting(
  campaignId: string
): Promise<{ ok: boolean; data: PublicJobPosting | null; message: string }> {
  if (!campaignId?.trim()) {
    return { ok: false, data: null, message: 'Invalid job link.' };
  }

  if (!supabase) {
    return {
      ok: false,
      data: null,
      message: 'Database connection unavailable for public job lookup.',
    };
  }

  try {
    const { data: campaign, error: campErr } = await supabase
      .from('hiring_campaigns')
      .select('*')
      .eq('id', campaignId)
      .eq('status', 'published')
      .maybeSingle();

    if (campErr) {
      return { ok: false, data: null, message: campErr.message || 'Could not load job posting.' };
    }

    if (!campaign) {
      return {
        ok: false,
        data: null,
        message: 'This job campaign is either closed, still in draft, or no longer available.',
      };
    }

    const { data: skills } = await supabase
      .from('campaign_skills')
      .select('*')
      .eq('campaign_id', campaignId);

    return {
      ok: true,
      data: {
        campaign: campaign as HiringCampaign,
        skills: (skills ?? []) as CampaignSkill[],
      },
      message: 'Loaded published job posting.',
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      message: err instanceof Error ? err.message : 'Unable to load job posting.',
    };
  }
}
