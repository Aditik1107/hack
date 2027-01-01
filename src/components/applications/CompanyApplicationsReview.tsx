import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileCode2,
  FileUp,
  Loader2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getSubmissionFileUrl,
  updateCompanyApplicationStatus,
} from '@/services/applicationService';
import type {
  ApplicationStatus,
  CompanyBlindApplicationItem,
} from '@/types/application';

interface CompanyApplicationsReviewProps {
  items: CompanyBlindApplicationItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void> | void;
  focusAssignmentsOnly?: boolean;
  onOpenEvaluation?: (submissionId: string) => void;
}

const REVIEW_STATUSES: Extract<
  ApplicationStatus,
  'Under Review' | 'Shortlisted' | 'Not Selected'
>[] = ['Under Review', 'Shortlisted', 'Not Selected'];

export function CompanyApplicationsReview({
  items,
  loading,
  error,
  onRefresh,
  focusAssignmentsOnly = false,
  onOpenEvaluation,
}: CompanyApplicationsReviewProps) {
  const { pushToast } = useToast();
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [openingFileId, setOpeningFileId] = useState<string | null>(null);

  const campaignsList = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (!map.has(item.campaign_id)) {
        map.set(item.campaign_id, item.job_title);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [items]);

  const baseItems = useMemo(() => {
    if (!focusAssignmentsOnly) return items;
    return items.filter((i) => i.submission_status === 'submitted' || Boolean(i.submission_id));
  }, [items, focusAssignmentsOnly]);

  const filtered = useMemo(() => {
    return baseItems.filter((item) => {
      if (selectedCampaignId !== 'all' && item.campaign_id !== selectedCampaignId) {
        return false;
      }
      if (selectedStatus !== 'all' && item.application_status !== selectedStatus) {
        return false;
      }
      return true;
    });
  }, [baseItems, selectedCampaignId, selectedStatus]);

  const stats = useMemo(() => {
    let submitted = 0;
    let underReview = 0;
    let shortlisted = 0;
    for (const item of items) {
      if (item.submission_status === 'submitted') submitted += 1;
      if (item.application_status === 'Under Review') underReview += 1;
      if (item.application_status === 'Shortlisted') shortlisted += 1;
    }
    return {
      total: items.length,
      submitted,
      underReview,
      shortlisted,
    };
  }, [items]);

  const handleStatusChange = async (
    applicationId: string,
    newStatus: Extract<ApplicationStatus, 'Under Review' | 'Shortlisted' | 'Not Selected'>
  ) => {
    setUpdatingId(applicationId);
    const res = await updateCompanyApplicationStatus(applicationId, newStatus);
    setUpdatingId(null);

    if (!res.ok) {
      pushToast({ title: 'Update failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: 'Anonymous candidate updated',
      description: res.message,
      variant: 'success',
    });
    await onRefresh();
  };

  const handleDownloadSubmissionFile = async (item: CompanyBlindApplicationItem) => {
    if (!item.file_path) return;
    setOpeningFileId(item.application_id);
    const res = await getSubmissionFileUrl(item.file_path);
    setOpeningFileId(null);

    if (!res.ok || !res.data) {
      pushToast({ title: 'File unavailable', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Blind Review Header */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              {focusAssignmentsOnly ? 'Anonymous Submissions' : 'Blind Applicant Review'}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              {focusAssignmentsOnly
                ? 'Practical Assignment Submissions'
                : 'Anonymous Applicants & Submissions'}
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Review submissions on evidence alone. Personal and college details stay masked.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Blind Identity Enforced
          </span>
        </div>

        {/* Summary Counters */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3.5">
            <p className="text-xs text-text-muted">Total Applications</p>
            <p className="mt-1 font-display text-2xl font-bold text-text-main">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3.5">
            <p className="text-xs text-text-muted">Assignments Submitted</p>
            <p className="mt-1 font-display text-2xl font-bold text-lime-700 dark:text-[#C8FF2E]">
              {stats.submitted}
            </p>
          </div>
          <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3.5">
            <p className="text-xs text-text-muted">Under Review</p>
            <p className="mt-1 font-display text-2xl font-bold text-lime-700 dark:text-[#C8FF2E]">
              {stats.underReview}
            </p>
          </div>
          <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3.5">
            <p className="text-xs text-text-muted">Shortlisted</p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-500 dark:text-[#A8FFCB]">
              {stats.shortlisted}
            </p>
          </div>
        </div>

        {/* Group / Filter Controls */}
        {baseItems.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs text-text-main"
            >
              <option value="all">All Campaigns ({campaignsList.length})</option>
              {campaignsList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs text-text-main"
            >
              <option value="all">All Statuses</option>
              <option value="Applied">Applied</option>
              <option value="Assignment Pending">Assignment Pending</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Not Selected">Not Selected</option>
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <span>Loading anonymous candidate records...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-7 w-7" />}
          badge="0 Matching Submissions"
          title={
            items.length === 0
              ? 'No Anonymous Applicants Yet'
              : 'No Submissions Match Current Filters'
          }
          description="Anonymous candidate IDs and submissions will appear here once applicants apply."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const tabSwitches = item.integrity_signals?.tab_switches ?? 0;
            const attempts = item.integrity_signals?.submission_attempts ?? 0;
            const hasReviewFlag = tabSwitches >= 5 || attempts > 1;
            const isUpdating = updatingId === item.application_id;

            return (
              <div
                key={item.application_id}
                className="glass-panel rounded-3xl p-5 shadow-glass space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-text-main">
                        {item.anonymous_applicant_id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.submission_status === 'submitted'
                            ? 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                            : 'border border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {item.submission_status === 'submitted'
                          ? 'Assignment Submitted'
                          : 'Assignment Draft / Pending'}
                      </span>
                      <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-[11px] font-semibold text-text-main">
                        Status: {item.application_status}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-text-main">
                      {item.job_title} •{' '}
                      <span className="text-xs font-normal text-text-muted">
                        {item.department || 'General'}
                      </span>
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Applied {new Date(item.applied_at).toLocaleString()}
                      </span>
                      {item.submitted_at && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          Submitted {new Date(item.submitted_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Status Controls + AI Evaluate Button */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.submission_id && onOpenEvaluation && (
                      <button
                        type="button"
                        onClick={() => onOpenEvaluation(item.submission_id!)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90"
                      >
                        <BrainCircuit className="h-3.5 w-3.5" />
                        <span>Evaluate &amp; Questions</span>
                      </button>
                    )}
                    {REVIEW_STATUSES.map((st) => {
                      const active = item.application_status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={isUpdating || active}
                          onClick={() => void handleStatusChange(item.application_id, st)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/20 dark:bg-[#C8FF2E]/20 text-text-main'
                              : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 hover:text-text-main'
                          } disabled:opacity-60`}
                        >
                          {active && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submission Evidence */}
                {(item.submission_text || item.file_path || item.submission_url) && (
                  <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-3">
                    {item.submission_text && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                          Candidate Notes &amp; Approach
                        </p>
                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-text-main">
                          {item.submission_text}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      {item.file_path && (
                        <button
                          type="button"
                          disabled={openingFileId === item.application_id}
                          onClick={() => void handleDownloadSubmissionFile(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20"
                        >
                          <FileUp className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          <span>
                            {openingFileId === item.application_id
                              ? 'Generating link...'
                              : `Open Submission File (${item.file_name ?? 'Download'})`}
                          </span>
                        </button>
                      )}

                      {item.submission_url && (
                        <a
                          href={item.submission_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1.5 text-xs font-semibold text-lime-800 hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20 dark:text-[#C8FF2E]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>External Project Link</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Privacy-Friendly Integrity Indicator */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[11px] ${
                    hasReviewFlag
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-200'
                      : 'border-line-subtle/10 bg-bg-inset/50 text-text-muted'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {hasReviewFlag ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    )}
                    <span>
                      Session Signals: <strong>{tabSwitches}</strong> tab switch(es),{' '}
                      <strong>{attempts}</strong> attempt(s).{' '}
                      {hasReviewFlag ? 'Review recommended.' : 'Normal.'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                    <FileCode2 className="h-3 w-3" />
                    Identity Locked Until Shortlist Finalization
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
