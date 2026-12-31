import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Radio,
  RefreshCw,
  Send,
  Webhook,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import {
  ALL_SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_META,
  autoSyndicateCampaignToSocials,
  buildDefaultCompanySocialSettings,
  buildPublicJobUrl,
  downloadSocialPosterPng,
  fetchCompanySocialSettings,
  generateSocialPosterDataUrl,
  saveCompanySocialSettings,
  updateCampaignSocialPostCaption,
} from '@/services/socialSyndicationService';
import type { CompanyCampaignBundle } from '@/types/campaign';
import type { CampaignSocialPost, CompanySocialSettings, SocialPlatform } from '@/types/social';

interface SocialDispatchModalProps {
  open: boolean;
  onClose: () => void;
  bundle: CompanyCampaignBundle | null;
  companyName: string;
  initialPosts: CampaignSocialPost[];
  justPublished?: boolean;
  onPostsUpdated?: (posts: CampaignSocialPost[]) => void;
}

export function SocialDispatchModal({
  open,
  onClose,
  bundle,
  companyName,
  initialPosts,
  justPublished = false,
  onPostsUpdated,
}: SocialDispatchModalProps) {
  const { pushToast } = useToast();
  const [posts, setPosts] = useState<CampaignSocialPost[]>(initialPosts);
  const [editingPlatform, setEditingPlatform] = useState<SocialPlatform | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [resyncing, setResyncing] = useState(false);
  const [settings, setSettings] = useState<CompanySocialSettings | null>(null);
  const [webhookInput, setWebhookInput] = useState('');

  useEffect(() => {
    setPosts(initialPosts);
  }, [initialPosts]);

  useEffect(() => {
    if (!open || !bundle) return;
    let cancelled = false;
    void fetchCompanySocialSettings(bundle.campaign.company_id).then((loaded) => {
      if (cancelled) return;
      setSettings(loaded);
      setWebhookInput(loaded.webhook_url);
    });
    return () => {
      cancelled = true;
    };
  }, [open, bundle]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const jobUrl = useMemo(
    () => (bundle ? buildPublicJobUrl(bundle.campaign.id) : ''),
    [bundle]
  );

  const posterInput = useMemo(() => {
    if (!bundle) return null;
    const required = bundle.skills
      .filter((s) => s.skill_category === 'required_technical')
      .map((s) => s.skill_name);
    const skillNames =
      required.length > 0 ? required : bundle.skills.map((s) => s.skill_name);

    return {
      companyName: companyName || bundle.campaign.company_name_snapshot,
      jobTitle: bundle.campaign.job_title,
      department: bundle.campaign.department,
      jobType: bundle.campaign.job_type,
      workMode: bundle.campaign.work_mode,
      jobLocation: bundle.campaign.job_location,
      vacancies: bundle.campaign.vacancies,
      skills: skillNames,
      applicationDeadline: bundle.campaign.application_deadline,
      includeBlindBadge: settings?.include_blind_badge ?? true,
      jobUrl,
    };
  }, [bundle, companyName, jobUrl, settings?.include_blind_badge]);

  const posterPreviewUrl = useMemo(() => {
    if (!open || !posterInput) return '';
    return generateSocialPosterDataUrl(posterInput);
  }, [open, posterInput]);

  if (!open || !bundle || typeof document === 'undefined') return null;

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      pushToast({ title: `${label} copied`, description: 'Ready to paste anywhere.', variant: 'success' });
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      pushToast({ title: 'Copy failed', description: 'Please copy the text manually.', variant: 'warning' });
    }
  };

  const handleSaveCaption = async (post: CampaignSocialPost) => {
    const updated = await updateCampaignSocialPostCaption(post, draftCaption);
    const nextPosts = posts.map((item) =>
      item.platform === post.platform ? updated : item
    );
    setPosts(nextPosts);
    onPostsUpdated?.(nextPosts);
    setEditingPlatform(null);
    pushToast({
      title: `${SOCIAL_PLATFORM_META[post.platform].name} caption updated`,
      description: 'Updated share link and saved to Supabase.',
      variant: 'success',
    });
  };

  const handleDispatchAll = async () => {
    if (!bundle) return;
    setResyncing(true);
    const activeSettings: CompanySocialSettings = {
      ...(settings ?? buildDefaultCompanySocialSettings(bundle.campaign.company_id)),
      auto_post_on_publish: true,
      enabled_platforms:
        settings?.enabled_platforms && settings.enabled_platforms.length > 0
          ? settings.enabled_platforms
          : [...ALL_SOCIAL_PLATFORMS],
      webhook_url: webhookInput.trim(),
    };
    await saveCompanySocialSettings(activeSettings);
    setSettings(activeSettings);

    const customCaptions: Partial<Record<SocialPlatform, string>> = {};
    for (const p of posts) {
      customCaptions[p.platform] = p.post_caption;
    }

    const res = await autoSyndicateCampaignToSocials({
      bundle,
      companyName: companyName || bundle.campaign.company_name_snapshot,
      settings: activeSettings,
      customCaptions,
    });

    setResyncing(false);
    setPosts(res.posts);
    onPostsUpdated?.(res.posts);
    pushToast({
      title: res.webhookDelivered ? 'Auto-posted via webhook' : 'All social posts synced',
      description: res.summary,
      variant: 'success',
    });
  };

  const handleOpenPlatformShare = async (post: CampaignSocialPost) => {
    if (post.platform === 'instagram') {
      if (posterInput) {
        downloadSocialPosterPng(posterInput);
      }
      await copyText(
        `ig-${post.platform}`,
        post.post_caption,
        'Instagram caption + 1080×1080 poster'
      );
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      return;
    }

    window.open(post.share_url, '_blank', 'noopener,noreferrer');
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Social Auto-Post Dispatch Hub"
      onClick={onClose}
    >
      <div
        className="glass-panel relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-lime-500/30 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-subtle/15 px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-lime-500/40 bg-lime-500/15 text-lime-700 dark:text-[#C8FF2E]">
              <Radio className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-text-main">
                  {justPublished
                    ? 'Campaign Published & Auto-Posted to Socials'
                    : 'Social Auto-Post Distribution Hub'}
                </h2>
                <span className="rounded-full border border-lime-500/35 bg-lime-500/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-lime-700 dark:text-[#C8FF2E]">
                  {posts.length} Channel{posts.length === 1 ? '' : 's'} Ready
                </span>
              </div>
              <p className="mt-0.5 text-xs text-text-muted">
                {bundle.campaign.job_title} • {companyName || bundle.campaign.company_name_snapshot}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle/20 bg-bg-inset text-text-muted transition hover:text-text-main"
            aria-label="Close social hub"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Public Shareable Job Link Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/10 bg-bg-inset/70 px-6 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Globe className="h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
            <span className="text-xs font-semibold text-text-muted">Public Job Link:</span>
            <code className="truncate rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1 font-mono text-xs text-text-main">
              {jobUrl}
            </code>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText('job-link', jobUrl, 'Public job link')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-1.5 text-xs font-semibold text-text-main transition hover:border-lime-500/45"
            >
              {copiedKey === 'job-link' ? (
                <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy Link
            </button>
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-lime-500/35 bg-lime-500/12 px-3 py-1.5 text-xs font-semibold text-lime-700 transition hover:bg-lime-500/20 dark:text-[#C8FF2E]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Public Page
            </a>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-[1fr_310px]">
          {/* Left: Per-Platform Dispatched Cards */}
          <div className="space-y-3.5">
            {posts.length === 0 ? (
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-8 text-center">
                <Radio className="mx-auto h-8 w-8 text-lime-700 dark:text-[#C8FF2E]" />
                <h3 className="mt-3 font-display text-base font-bold text-text-main">
                  Not Yet Syndicated to Socials
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-text-muted">
                  Generate and auto-dispatch tailored posts across LinkedIn, X, WhatsApp, Telegram,
                  and Instagram in one click.
                </p>
                <button
                  type="button"
                  disabled={resyncing}
                  onClick={() => void handleDispatchAll()}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-text-main px-4 py-2.5 text-xs font-bold text-bg-primary transition hover:opacity-90 disabled:opacity-50"
                >
                  {resyncing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Auto-Post to All 5 Socials Now
                </button>
              </div>
            ) : (
              posts.map((post) => {
                const meta = SOCIAL_PLATFORM_META[post.platform];
                const isEditing = editingPlatform === post.platform;
                const isWebhook = post.status === 'webhook_delivered';

                return (
                  <div
                    key={post.platform}
                    className="rounded-2xl border border-line-subtle/15 bg-bg-inset/65 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-text-main font-mono text-xs font-bold text-bg-primary">
                          {meta.shortLabel}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-text-main">{meta.name}</p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                isWebhook
                                  ? 'border border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-[#A8FFCB]'
                                  : 'border border-lime-500/35 bg-lime-500/12 text-lime-700 dark:text-[#C8FF2E]'
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {isWebhook ? 'Webhook Delivered' : 'Auto-Dispatched'}
                            </span>
                          </div>
                          <p className="text-[11px] text-text-muted">{meta.audienceHint}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingPlatform(null);
                            } else {
                              setEditingPlatform(post.platform);
                              setDraftCaption(post.post_caption);
                            }
                          }}
                          className="rounded-lg border border-line-subtle/20 bg-bg-card px-2.5 py-1.5 text-[11px] font-semibold text-text-muted hover:text-text-main"
                        >
                          {isEditing ? 'Cancel' : 'Edit Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(`cap-${post.platform}`, post.post_caption, `${meta.name} caption`)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-line-subtle/20 bg-bg-card px-2.5 py-1.5 text-[11px] font-semibold text-text-main hover:border-lime-500/45"
                        >
                          {copiedKey === `cap-${post.platform}` ? (
                            <Check className="h-3 w-3 text-lime-600 dark:text-[#C8FF2E]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenPlatformShare(post)}
                          className="inline-flex items-center gap-1 rounded-lg bg-lime-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-[#090B0E]"
                        >
                          <Send className="h-3 w-3" />
                          {post.platform === 'instagram' ? 'Poster + IG' : `Post on ${meta.name}`}
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={5}
                          value={draftCaption}
                          onChange={(e) => setDraftCaption(e.target.value)}
                          className="w-full rounded-xl border border-lime-500/40 bg-bg-card p-3 text-xs leading-relaxed text-text-main focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => void handleSaveCaption(post)}
                            className="rounded-lg bg-text-main px-3 py-1.5 text-xs font-semibold text-bg-primary"
                          >
                            Save Caption
                          </button>
                        </div>
                      </div>
                    ) : (
                      <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line-subtle/10 bg-bg-card/80 p-3 font-sans text-xs leading-relaxed text-text-main">
                        {post.post_caption}
                      </pre>
                    )}

                    {post.response_summary && (
                      <p className="font-mono text-[10px] text-text-muted">
                        {post.response_summary}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right Sidebar: 1080x1080 Branded Poster & Webhook Re-Sync */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  1080×1080 Social Poster
                </p>
                <span className="rounded-md bg-lime-500/12 px-2 py-0.5 font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">
                  PNG
                </span>
              </div>

              {posterPreviewUrl && (
                <div className="overflow-hidden rounded-xl border border-line-subtle/20 bg-black">
                  <img
                    src={posterPreviewUrl}
                    alt={`${bundle.campaign.job_title} social poster`}
                    className="aspect-square w-full object-cover"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (posterInput && downloadSocialPosterPng(posterInput)) {
                    pushToast({
                      title: 'Poster downloaded',
                      description: '1080×1080 PNG ready for Instagram, LinkedIn, or X.',
                      variant: 'success',
                    });
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-lime-500/40 bg-lime-500/12 px-4 py-2.5 text-xs font-bold text-lime-700 transition hover:bg-lime-500/20 dark:text-[#C8FF2E]"
              >
                <Download className="h-4 w-4" />
                Download 1080×1080 Poster
              </button>
            </div>

            {/* Automation Webhook Quick Re-Sync */}
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-4 space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-text-main">
                <Webhook className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                Automation Webhook
              </p>
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://hook.make.com/..."
                className="w-full rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-2 font-mono text-[11px] text-text-main focus:border-lime-500/50 focus:outline-none"
              />
              <button
                type="button"
                disabled={resyncing}
                onClick={() => void handleDispatchAll()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-2 text-xs font-semibold text-text-main transition hover:border-lime-500/45 disabled:opacity-50"
              >
                {resyncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Re-Sync &amp; Auto-Post All
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line-subtle/15 px-6 py-4">
          <p className="text-xs text-text-muted">
            Every published role keeps a persistent social hub inside Company Campaigns.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-text-main px-5 py-2.5 text-xs font-bold text-bg-primary transition hover:opacity-90"
          >
            {justPublished ? 'Done — View Campaigns' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
