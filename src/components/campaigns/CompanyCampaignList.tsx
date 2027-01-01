import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  Plus,
  Radio,
  Rocket,
  Trash2,
  Users,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import { deleteCampaignDraft, updateCampaignStatus } from '@/services/campaignService';
import {
  autoSyndicateCampaignToSocials,
  fetchCompanySocialPostsMap,
  fetchCompanySocialSettings,
} from '@/services/socialSyndicationService';
import type { CampaignStats, CampaignStatus, CompanyCampaignBundle } from '@/types/campaign';
import type { CampaignSocialPost } from '@/types/social';
import { isDeadlineElapsed } from '@/utils/campaignDeadline';
import { SocialDispatchModal } from './SocialDispatchModal';

interface CompanyCampaignListProps {
  campaigns: CompanyCampaignBundle[];
  stats: CampaignStats;
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void> | void;
}

type StatusFilter = 'all' | CampaignStatus;

export function CompanyCampaignList({
  campaigns,
  stats,
  loading,
  error,
  onRefresh,
}: CompanyCampaignListProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [socialPostsByCampaign, setSocialPostsByCampaign] = useState<
    Record<string, CampaignSocialPost[]>
  >({});
  const [activeSocialBundle, setActiveSocialBundle] = useState<CompanyCampaignBundle | null>(null);

  const companyId = campaigns[0]?.campaign.company_id ?? '';

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    void fetchCompanySocialPostsMap(companyId).then((map) => {
      if (!cancelled) {
        setSocialPostsByCampaign(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [companyId, campaigns.length]);

  const filtered =
    filter === 'all'
      ? campaigns
      : campaigns.filter((c) => c.campaign.status === filter);

  const handleStatusChange = async (campaignId: string, nextStatus: CampaignStatus) => {
    setBusyId(campaignId);
    const res = await updateCampaignStatus(campaignId, nextStatus);
    if (!res.ok) {
      setBusyId(null);
      pushToast({ title: 'Update failed', description: res.message, variant: 'warning' });
      return;
    }

    if (nextStatus === 'published') {
      const targetBundle = campaigns.find((c) => c.campaign.id === campaignId);
      if (targetBundle && (socialPostsByCampaign[campaignId]?.length ?? 0) === 0) {
        const settings = await fetchCompanySocialSettings(targetBundle.campaign.company_id);
        if (settings.auto_post_on_publish && settings.enabled_platforms.length > 0) {
          const synced = await autoSyndicateCampaignToSocials({
            bundle: {
              ...targetBundle,
              campaign: { ...targetBundle.campaign, status: 'published' },
            },
            companyName: targetBundle.campaign.company_name_snapshot,
            settings,
          });
          setSocialPostsByCampaign((prev) => ({
            ...prev,
            [campaignId]: synced.posts,
          }));
        }
      }
    }

    setBusyId(null);
    pushToast({
      title: `Campaign ${nextStatus}`,
      description:
        nextStatus === 'published'
          ? 'Campaign is live and synced with your Social Distribution Hub.'
          : `Status updated to ${nextStatus}.`,
      variant: 'success',
    });
    await onRefresh();
  };

  const handleDeleteDraft = async (campaignId: string, title: string) => {
    setBusyId(campaignId);
    const res = await deleteCampaignDraft(campaignId);
    setBusyId(null);
    if (!res.ok) {
      pushToast({ title: 'Delete failed', description: res.message, variant: 'warning' });
      return;
    }
    pushToast({
      title: 'Draft deleted',
      description: `Removed draft "${title}".`,
      variant: 'info',
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header + Create Button */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 shadow-glass">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
            Hiring Campaigns
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-text-main">
            Hiring Campaigns
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Create roles, practical assignments, and shortlist rules.
          </p>
        </div>

        <MagneticButton
          variant="primary"
          onClick={() => navigate('/company/campaigns/new')}
        >
          <Plus className="h-4 w-4" />
          <span>Create Campaign</span>
        </MagneticButton>
      </div>

      {/* Campaign Statistics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-text-muted">Active (Published)</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-500 dark:text-[#A8FFCB]">
            {stats.published}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-text-muted">Drafts</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-500 dark:text-amber-300">
            {stats.draft}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-text-muted">Closed</p>
          <p className="mt-1 font-display text-2xl font-bold text-text-main">
            {stats.closed}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-text-muted">Open Vacancies</p>
          <p className="mt-1 font-display text-2xl font-bold text-lime-700 dark:text-[#C8FF2E]">
            {stats.totalVacanciesOpen}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: `All (${stats.total})` },
            { id: 'published', label: `Active (${stats.published})` },
            { id: 'draft', label: `Drafts (${stats.draft})` },
            { id: 'closed', label: `Closed (${stats.closed})` },
          ] as { id: StatusFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              filter === tab.id
                ? 'border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main'
                : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <span>Loading your hiring campaigns...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-7 w-7" />}
          badge={filter === 'all' ? '0 Campaigns' : `0 ${filter}`}
          title={
            filter === 'all'
              ? 'No Hiring Campaigns Yet'
              : `No ${filter} campaigns`
          }
          description="Create your first campaign with required skills and a practical task."
          action={
            <MagneticButton
              variant="primary"
              onClick={() => navigate('/company/campaigns/new')}
            >
              <Rocket className="h-4 w-4" />
              <span>Create First Campaign</span>
            </MagneticButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((bundle) => {
            const { campaign, skills, assignment, oaConfig } = bundle;
            const reqSkills = skills.filter((s) => s.skill_category === 'required_technical');
            const isBusy = busyId === campaign.id;
            const deadlineExpired =
              campaign.status === 'published' && isDeadlineElapsed(campaign.application_deadline);
            const socialCount = socialPostsByCampaign[campaign.id]?.length ?? 0;

            return (
              <div
                key={campaign.id}
                className="glass-panel rounded-3xl p-5 shadow-glass transition hover:border-lime-600/35 dark:hover:border-[#C8FF2E]/35"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                          campaign.status === 'published'
                            ? 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                            : campaign.status === 'closed'
                              ? 'border border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                              : 'border border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {campaign.status === 'published' && <CheckCircle2 className="h-3 w-3" />}
                        {campaign.status === 'closed' && <Lock className="h-3 w-3" />}
                        {campaign.status === 'draft' && <FileText className="h-3 w-3" />}
                        {campaign.status}
                      </span>
                      {deadlineExpired && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-rose-500 dark:text-rose-300">
                          Deadline Passed
                        </span>
                      )}
                      <span className="text-xs text-text-muted">
                        {campaign.department || 'General'}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-text-main">
                      {campaign.job_title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5" />
                        {campaign.job_type}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {campaign.work_mode}
                        {campaign.job_location ? ` (${campaign.job_location})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {campaign.vacancies} vacancy(ies) • Shortlist max {campaign.max_shortlist_size}
                      </span>
                      {campaign.application_deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Deadline: {campaign.application_deadline}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {campaign.status === 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setActiveSocialBundle(bundle)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lime-500/40 bg-lime-500/12 px-3.5 py-2 text-xs font-semibold text-lime-700 transition hover:bg-lime-500/20 dark:text-[#C8FF2E]"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        {socialCount > 0 ? `Socials (${socialCount})` : 'Auto-Post Socials'}
                      </button>
                    )}

                    {campaign.status !== 'draft' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => navigate(`/company/campaigns/${campaign.id}/decisions`)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
                      >
                        Decisions &amp; Closure
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => navigate(`/company/campaigns/${campaign.id}/edit`)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                      Edit
                    </button>

                    {campaign.status === 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(campaign.id, 'closed')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20 dark:text-rose-300"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Close
                      </button>
                    )}

                    {campaign.status === 'closed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(campaign.id, 'published')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-500/20 dark:text-[#A8FFCB]"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Reopen
                      </button>
                    )}

                    {campaign.status === 'draft' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleDeleteDraft(campaign.id, campaign.job_title)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs font-semibold text-text-muted hover:border-rose-500/40 hover:text-rose-400"
                        aria-label="Delete draft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {reqSkills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {reqSkills.slice(0, 8).map((s) => (
                      <span
                        key={s.id}
                        className="rounded-lg border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-2.5 py-0.5 text-[11px] font-medium text-text-main"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                )}

                {(assignment?.assignment_title || oaConfig) && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-subtle/10 pt-2.5 text-xs text-text-muted">
                    {assignment?.assignment_title && (
                      <span>
                        Assignment ({assignment.assignment_source === 'meritiq_generated' ? 'MeritIQ' : 'Company'}):{' '}
                        <span className="font-semibold text-text-main">
                          {assignment.assignment_title}
                        </span>
                      </span>
                    )}
                    {oaConfig?.enabled && (
                      <span>
                        Coding / OA ({oaConfig.oa_source === 'meritiq_generated' ? 'MeritIQ' : 'Company'}):{' '}
                        <span className="font-semibold text-text-main">
                          {oaConfig.oa_mode.toUpperCase()} • {oaConfig.duration_minutes}m • {oaConfig.proctoring_level}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <SocialDispatchModal
        open={Boolean(activeSocialBundle)}
        onClose={() => setActiveSocialBundle(null)}
        bundle={activeSocialBundle}
        companyName={activeSocialBundle?.campaign.company_name_snapshot ?? ''}
        initialPosts={
          activeSocialBundle
            ? (socialPostsByCampaign[activeSocialBundle.campaign.id] ?? [])
            : []
        }
        onPostsUpdated={(updatedPosts) => {
          if (!activeSocialBundle) return;
          setSocialPostsByCampaign((prev) => ({
            ...prev,
            [activeSocialBundle.campaign.id]: updatedPosts,
          }));
        }}
      />
    </div>
  );
}
