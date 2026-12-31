import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Hash,
  Radio,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import {
  ALL_SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_META,
  buildPublicJobUrl,
  generateSocialCaptions,
  sanitizeHashtags,
} from '@/services/socialSyndicationService';
import type { CompanySocialSettings, SocialPlatform } from '@/types/social';

interface SocialSyndicationPanelProps {
  settings: CompanySocialSettings;
  onChange: (next: CompanySocialSettings) => void;
  companyName: string;
  campaignId?: string;
  jobTitle: string;
  department: string;
  jobType: string;
  workMode: string;
  jobLocation: string;
  vacancies: number;
  applicationDeadline?: string | null;
  requiredSkills: string[];
}

export function SocialSyndicationPanel({
  settings,
  onChange,
  companyName,
  campaignId,
  jobTitle,
  department,
  jobType,
  workMode,
  jobLocation,
  vacancies,
  applicationDeadline,
  requiredSkills,
}: SocialSyndicationPanelProps) {
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatform>('linkedin');
  const [showWebhookConfig, setShowWebhookConfig] = useState(Boolean(settings.webhook_url));
  const [hashtagInput, setHashtagInput] = useState(settings.default_hashtags.join(', '));

  const jobUrl = useMemo(() => buildPublicJobUrl(campaignId || 'live-role'), [campaignId]);

  const captions = useMemo(
    () =>
      generateSocialCaptions({
        companyName,
        jobTitle,
        department,
        jobType,
        workMode,
        jobLocation,
        vacancies,
        applicationDeadline,
        requiredSkills,
        hashtags: settings.default_hashtags,
        includeBlindBadge: settings.include_blind_badge,
        jobUrl,
      }),
    [
      applicationDeadline,
      companyName,
      department,
      jobLocation,
      jobTitle,
      jobType,
      jobUrl,
      requiredSkills,
      settings.default_hashtags,
      settings.include_blind_badge,
      vacancies,
      workMode,
    ]
  );

  const togglePlatform = (platform: SocialPlatform) => {
    const exists = settings.enabled_platforms.includes(platform);
    const nextPlatforms = exists
      ? settings.enabled_platforms.filter((p) => p !== platform)
      : [...settings.enabled_platforms, platform];
    onChange({
      ...settings,
      enabled_platforms: nextPlatforms,
    });
    if (!exists) {
      setPreviewPlatform(platform);
    }
  };

  const selectAllPlatforms = () => {
    onChange({
      ...settings,
      auto_post_on_publish: true,
      enabled_platforms: [...ALL_SOCIAL_PLATFORMS],
    });
  };

  const handleHashtagBlur = () => {
    const parsed = sanitizeHashtags(hashtagInput.split(/[\s,]+/));
    setHashtagInput(parsed.join(', '));
    onChange({
      ...settings,
      default_hashtags: parsed,
    });
  };

  const activeCount = settings.enabled_platforms.length;

  return (
    <div className="rounded-2xl border border-lime-500/25 bg-bg-inset/75 p-5 space-y-4">
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-500/35 bg-lime-500/12 text-lime-700 dark:text-[#C8FF2E]">
            <Radio className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-bold text-text-main">
                Auto-Post to All Social Channels on Publish
              </h3>
              <span className="rounded-full border border-lime-500/30 bg-lime-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-lime-700 dark:text-[#C8FF2E]">
                {settings.auto_post_on_publish ? `${activeCount}/5 Active` : 'Paused'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-text-muted">
              Publishing automatically creates a public job page, generates tailored social posts + a
              1080×1080 branded card, and fires your automation webhook if connected.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
          <span className="text-xs font-semibold text-text-muted">
            {settings.auto_post_on_publish ? 'Enabled' : 'Off'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.auto_post_on_publish}
            onClick={() =>
              onChange({
                ...settings,
                auto_post_on_publish: !settings.auto_post_on_publish,
              })
            }
            className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
              settings.auto_post_on_publish
                ? 'border-lime-500/60 bg-lime-500/25 dark:bg-[#C8FF2E]/30'
                : 'border-line-subtle/25 bg-bg-card'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full transition ${
                settings.auto_post_on_publish
                  ? 'translate-x-5 bg-lime-600 dark:bg-[#C8FF2E]'
                  : 'translate-x-1 bg-text-muted'
              }`}
            />
          </button>
        </label>
      </div>

      {settings.auto_post_on_publish && (
        <>
          {/* Platform Toggle Pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Target Channels
              </p>
              {activeCount < ALL_SOCIAL_PLATFORMS.length && (
                <button
                  type="button"
                  onClick={selectAllPlatforms}
                  className="text-[11px] font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                >
                  Enable all 5 channels
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {ALL_SOCIAL_PLATFORMS.map((platform) => {
                const meta = SOCIAL_PLATFORM_META[platform];
                const selected = settings.enabled_platforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => togglePlatform(platform)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-lime-500/45 bg-lime-500/10 text-text-main shadow-sm'
                        : 'border-line-subtle/15 bg-bg-card/60 text-text-muted hover:text-text-main'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-bold ${
                          selected
                            ? 'bg-lime-600 text-white dark:bg-[#C8FF2E] dark:text-[#090B0E]'
                            : 'bg-bg-inset text-text-muted'
                        }`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="truncate text-xs font-semibold">{meta.name}</span>
                    </span>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Copy Preview Tabs */}
          <div className="rounded-xl border border-line-subtle/15 bg-bg-card/80 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {ALL_SOCIAL_PLATFORMS.map((platform) => {
                  const meta = SOCIAL_PLATFORM_META[platform];
                  const isPreview = previewPlatform === platform;
                  return (
                    <button
                      key={`tab-${platform}`}
                      type="button"
                      onClick={() => setPreviewPlatform(platform)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        isPreview
                          ? 'bg-text-main text-bg-primary'
                          : 'bg-bg-inset text-text-muted hover:text-text-main'
                      }`}
                    >
                      {meta.name}
                    </button>
                  );
                })}
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-text-muted">
                <Globe className="h-3 w-3" />
                Live public job link auto-attached
              </span>
            </div>

            <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line-subtle/10 bg-bg-inset/80 p-3 font-sans text-xs leading-relaxed text-text-main">
              {captions[previewPlatform]}
            </pre>
          </div>

          {/* Hashtags + Blind Badge + Optional Webhook */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line-subtle/15 bg-bg-card/60 p-3">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                <Hash className="h-3.5 w-3.5" />
                Default Hashtags
              </label>
              <input
                type="text"
                value={hashtagInput}
                onChange={(e) => setHashtagInput(e.target.value)}
                onBlur={handleHashtagBlur}
                placeholder="MeritIQ, BlindHiring, NowHiring"
                className="mt-1.5 w-full rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1.5 text-xs text-text-main focus:border-lime-500/50 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-subtle/15 bg-bg-card/60 p-3">
              <input
                type="checkbox"
                checked={settings.include_blind_badge}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    include_blind_badge: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-lime-500"
              />
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-text-main">
                  <ShieldCheck className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  Highlight Blind Skill-First Hiring
                </p>
                <p className="text-[11px] text-text-muted">
                  Adds the zero-college-bias badge to captions &amp; social poster cards.
                </p>
              </div>
            </label>
          </div>

          {/* Optional Direct Automation Webhook */}
          <div className="rounded-xl border border-line-subtle/15 bg-bg-card/50">
            <button
              type="button"
              onClick={() => setShowWebhookConfig((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-text-main"
            >
              <span className="inline-flex items-center gap-2">
                <Webhook className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                Direct Automation Webhook (Make / Zapier / n8n / Buffer)
                {settings.webhook_url.trim() && (
                  <span className="rounded-full bg-lime-500/15 px-2 py-0.5 font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">
                    Connected
                  </span>
                )}
              </span>
              {showWebhookConfig ? (
                <ChevronUp className="h-4 w-4 text-text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-text-muted" />
              )}
            </button>

            {showWebhookConfig && (
              <div className="border-t border-line-subtle/10 px-3.5 pb-3.5 pt-2.5 space-y-2">
                <input
                  type="url"
                  value={settings.webhook_url}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      webhook_url: e.target.value,
                    })
                  }
                  placeholder="https://hook.make.com/... or https://hooks.zapier.com/..."
                  className="w-full rounded-lg border border-line-subtle/20 bg-bg-inset px-3 py-2 font-mono text-xs text-text-main focus:border-lime-500/50 focus:outline-none"
                />
                <p className="text-[11px] leading-relaxed text-text-muted">
                  Optional: Paste a Make, Zapier, n8n, or Buffer webhook URL to push new job posts
                  directly to your company LinkedIn, X, Telegram, WhatsApp, and Instagram accounts
                  the moment you hit Publish. Leave blank to use MeritIQ&apos;s built-in Social Hub
                  with instant pre-filled share actions &amp; downloadable 1080×1080 posters.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
