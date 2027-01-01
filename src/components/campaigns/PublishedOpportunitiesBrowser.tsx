import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileCode2,
  FileUp,
  Filter,
  Loader2,
  Lock,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import { WORK_MODE_OPTIONS } from '@/data/campaignOptions';
import { applyToCampaign } from '@/services/applicationService';
import { getCampaignReferenceUrl } from '@/services/campaignService';
import type { ApplicantApplicationBundle } from '@/types/application';
import type { PublishedOpportunity, WorkMode } from '@/types/campaign';
import { isCampaignApplicationClosed } from '@/utils/campaignDeadline';

interface PublishedOpportunitiesBrowserProps {
  opportunities: PublishedOpportunity[];
  applications?: ApplicantApplicationBundle[];
  loading: boolean;
  error: string | null;
  onApplicationCreated?: () => Promise<void> | void;
}

export function PublishedOpportunitiesBrowser({
  opportunities,
  applications = [],
  loading,
  error,
  onApplicationCreated,
}: PublishedOpportunitiesBrowserProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorkMode, setSelectedWorkMode] = useState<'all' | WorkMode>('all');
  const [skillFilter, setSkillFilter] = useState('');
  const [activeDetail, setActiveDetail] = useState<PublishedOpportunity | null>(null);
  const [openingRef, setOpeningRef] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [recentAppliedMap, setRecentAppliedMap] = useState<
    Record<string, { application_id: string; anonymous_applicant_id: string }>
  >({});

  const applicationByCampaign = useMemo(() => {
    const map = new Map<
      string,
      { application_id: string; anonymous_applicant_id: string; status: string }
    >();
    for (const item of applications) {
      map.set(item.campaign.id, {
        application_id: item.application.id,
        anonymous_applicant_id: item.application.anonymous_applicant_id,
        status: item.application.application_status,
      });
    }
    for (const [campaignId, recent] of Object.entries(recentAppliedMap)) {
      if (!map.has(campaignId)) {
        map.set(campaignId, {
          application_id: recent.application_id,
          anonymous_applicant_id: recent.anonymous_applicant_id,
          status: 'Assignment Pending',
        });
      }
    }
    return map;
  }, [applications, recentAppliedMap]);

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    for (const opp of opportunities) {
      for (const s of opp.skills) {
        if (s.skill_category === 'required_technical') {
          set.add(s.skill_name);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [opportunities]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const skillQ = skillFilter.trim().toLowerCase();

    return opportunities.filter((opp) => {
      if (selectedWorkMode !== 'all' && opp.campaign.work_mode !== selectedWorkMode) {
        return false;
      }
      if (q) {
        const hay =
          `${opp.campaign.job_title} ${opp.campaign.company_name_snapshot} ${opp.campaign.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (skillQ) {
        const hasSkill = opp.skills.some((s) =>
          s.skill_name.toLowerCase().includes(skillQ)
        );
        if (!hasSkill) return false;
      }
      return true;
    });
  }, [opportunities, searchQuery, selectedWorkMode, skillFilter]);

  const handleOpenReferenceFile = async (path: string) => {
    setOpeningRef(true);
    const res = await getCampaignReferenceUrl(path);
    setOpeningRef(false);
    if (!res.ok || !res.data) {
      pushToast({ title: 'Could not open reference file', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const handleApply = async (opp: PublishedOpportunity) => {
    if (isCampaignApplicationClosed(opp.campaign, opp.assignment)) {
      pushToast({
        title: 'Applications closed',
        description: 'The application deadline for this campaign has already passed.',
        variant: 'warning',
      });
      return;
    }

    const campaignId = opp.campaign.id;
    setApplyingId(campaignId);
    const res = await applyToCampaign(campaignId);
    setApplyingId(null);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Application failed', description: res.message, variant: 'warning' });
      return;
    }

    setRecentAppliedMap((prev) => ({
      ...prev,
      [campaignId]: {
        application_id: res.data!.application_id,
        anonymous_applicant_id: res.data!.anonymous_applicant_id,
      },
    }));

    pushToast({
      title: 'Application confirmed',
      description: `Assigned Anonymous ID ${res.data.anonymous_applicant_id}. Assignment workspace is ready.`,
      variant: 'success',
    });

    await onApplicationCreated?.();
  };

  return (
    <div className="space-y-6">
      {/* Header & Blind Hiring Guarantee */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              Published Opportunities
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Open Roles
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Apply anonymously and complete each role&apos;s practical task.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Unique Anonymous ID Per Campaign
          </span>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by job title, company, or team..."
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset py-2.5 pr-3 pl-10 text-xs text-text-main placeholder:text-text-muted focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
            />
          </div>

          <div className="relative md:col-span-4">
            <Filter className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              list="opportunity-skills-list"
              placeholder="Filter by required skill (e.g. Python, SQL)"
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset py-2.5 pr-3 pl-10 text-xs text-text-main placeholder:text-text-muted focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
            />
            <datalist id="opportunity-skills-list">
              {availableSkills.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedWorkMode}
              onChange={(e) => setSelectedWorkMode(e.target.value as 'all' | WorkMode)}
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
            >
              <option value="all">All Work Modes</option>
              {WORK_MODE_OPTIONS.map((wm) => (
                <option key={wm.value} value={wm.value}>
                  {wm.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <span>Loading published hiring campaigns...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-7 w-7" />}
          badge={opportunities.length === 0 ? '0 Published Roles' : 'No Filter Matches'}
          title={
            opportunities.length === 0
              ? 'No Published Hiring Campaigns Yet'
              : 'No Opportunities Match Your Filters'
          }
          description={
            opportunities.length === 0
              ? 'Open roles will appear here once companies publish campaigns.'
              : 'Try adjusting or clearing your filters.'
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((opp) => {
            const { campaign, skills, assignment } = opp;
            const reqSkills = skills.filter((s) => s.skill_category === 'required_technical');
            const existingApp = applicationByCampaign.get(campaign.id);
            const isDeadlineOver = isCampaignApplicationClosed(campaign, assignment);

            return (
              <div
                key={campaign.id}
                className="glass-panel flex flex-col justify-between rounded-3xl p-5 shadow-glass transition hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                        {campaign.company_name_snapshot || 'MeritIQ Partner'} •{' '}
                        {campaign.department || 'Engineering'}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-text-main">
                        {campaign.job_title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {existingApp && (
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                          Applied
                        </span>
                      )}
                      {!existingApp && isDeadlineOver && (
                        <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                          Deadline Passed
                        </span>
                      )}
                      <span className="rounded-full border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 text-[11px] font-semibold text-text-main">
                        {campaign.job_type}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {campaign.work_mode}
                      {campaign.job_location ? ` • ${campaign.job_location}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {campaign.vacancies} role(s)
                    </span>
                    {campaign.application_deadline && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {campaign.application_deadline}
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-3 text-xs leading-relaxed text-text-muted">
                    {campaign.job_description}
                  </p>

                  {reqSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {reqSkills.slice(0, 6).map((s) => (
                        <span
                          key={s.id}
                          className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-[11px] font-medium text-text-main"
                        >
                          {s.skill_name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line-subtle/10 pt-3">
                  <div className="truncate text-[11px] text-text-muted">
                    {assignment?.assignment_title ? (
                      <span className="inline-flex items-center gap-1">
                        <FileCode2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        {assignment.assignment_title}
                      </span>
                    ) : (
                      <span>Practical task included</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveDetail(opp)}
                    className="shrink-0 rounded-xl bg-zinc-950 px-3.5 py-1.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90"
                  >
                    {existingApp ? 'View Application' : isDeadlineOver ? 'View Details' : 'View Details & Apply'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Opportunity Detail, Practical Assignment & Apply Modal */}
      {activeDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-line-subtle/10 pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  {activeDetail.campaign.company_name_snapshot} •{' '}
                  {activeDetail.campaign.department}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-text-main">
                  {activeDetail.campaign.job_title}
                </h2>
                <p className="mt-1 text-xs text-text-muted">
                  {activeDetail.campaign.job_type} • {activeDetail.campaign.work_mode}
                  {activeDetail.campaign.job_location
                    ? ` (${activeDetail.campaign.job_location})`
                    : ''}{' '}
                  • Min Experience: {activeDetail.campaign.min_experience_years} yrs •{' '}
                  {activeDetail.campaign.vacancies} vacancy(ies)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetail(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2 text-text-muted hover:text-text-main"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm">
              {/* Key Deadlines & Format Summary */}
              <div className="grid gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-text-muted">Application Deadline</p>
                  <p className="mt-0.5 font-semibold text-text-main">
                    {activeDetail.campaign.application_deadline || 'Open'}
                  </p>
                </div>
                <div>
                  <p className="text-text-muted">Assignment Submission Due</p>
                  <p className="mt-0.5 font-semibold text-text-main">
                    {activeDetail.assignment?.submission_deadline
                      ? new Date(activeDetail.assignment.submission_deadline).toLocaleString()
                      : activeDetail.campaign.application_deadline || 'Flexible'}
                  </p>
                </div>
                <div>
                  <p className="text-text-muted">Required Submission Format</p>
                  <p className="mt-0.5 font-semibold text-text-main">
                    {activeDetail.assignment?.accepted_formats?.join(', ') || 'GitHub / PDF'}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Job Description
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-text-main">
                  {activeDetail.campaign.job_description}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Required Technical Skills
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeDetail.skills
                      .filter((s) => s.skill_category === 'required_technical')
                      .map((s) => (
                        <span
                          key={s.id}
                          className="rounded-lg border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 text-xs text-text-main"
                        >
                          {s.skill_name}
                        </span>
                      ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Preferred &amp; Soft Skills
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeDetail.skills
                      .filter((s) => s.skill_category !== 'required_technical')
                      .map((s) => (
                        <span
                          key={s.id}
                          className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-xs text-text-muted"
                        >
                          {s.skill_name}
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              {/* Practical Assignment */}
              {activeDetail.assignment && (
                <div className="rounded-2xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/5 dark:bg-[#C8FF2E]/5 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                    <h3 className="font-display text-base font-bold text-text-main">
                      Practical Assignment: {activeDetail.assignment.assignment_title}
                    </h3>
                  </div>

                  <p className="whitespace-pre-line text-xs leading-relaxed text-text-main">
                    {activeDetail.assignment.instructions}
                  </p>

                  {activeDetail.assignment.reference_file_path && (
                    <button
                      type="button"
                      disabled={openingRef}
                      onClick={() =>
                        void handleOpenReferenceFile(activeDetail.assignment!.reference_file_path!)
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
                    >
                      <FileUp className="h-3.5 w-3.5" />
                      {openingRef
                        ? 'Opening...'
                        : `Download Reference: ${activeDetail.assignment.reference_file_name ?? 'Brief'}`}
                    </button>
                  )}
                </div>
              )}

              {/* Apply / Already Applied Confirmation */}
              {(() => {
                const existing = applicationByCampaign.get(activeDetail.campaign.id);
                if (existing) {
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500 dark:text-[#A8FFCB]" />
                        <div>
                          <p className="font-semibold text-text-main">
                            Application Confirmed • Anonymous ID:{' '}
                            <span className="font-mono">{existing.anonymous_applicant_id}</span>
                          </p>
                          <p className="mt-0.5 text-text-muted">
                            Status: {existing.status}. Your personal details remain hidden.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDetail(null);
                          navigate(`/applicant/assignments/${existing.application_id}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                      >
                        <span>Open Assignment Workspace</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                }

                const isDeadlineOver = isCampaignApplicationClosed(
                  activeDetail.campaign,
                  activeDetail.assignment
                );

                if (isDeadlineOver) {
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-300" />
                        <div>
                          <p className="font-semibold text-text-main">Applications Closed</p>
                          <p className="mt-0.5 text-text-muted">
                            {activeDetail.campaign.application_deadline
                              ? `The application deadline (${activeDetail.campaign.application_deadline}) has passed. New applications are no longer accepted.`
                              : 'This campaign is no longer accepting new applications.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }

                const isApplying = applyingId === activeDetail.campaign.id;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-bg-inset/80 p-4 text-xs">
                    <div>
                      <p className="font-semibold text-text-main">
                        Apply Anonymously
                      </p>
                      <p className="mt-0.5 text-text-muted">
                        Generates a blind ID and unlocks your assignment workspace.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => void handleApply(activeDetail)}
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90 disabled:opacity-50"
                    >
                      {isApplying ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>{isApplying ? 'Applying...' : 'Apply Now'}</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
