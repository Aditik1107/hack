import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Info,
  Megaphone,
  RefreshCw,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ApplicationsOverTimeChart,
  CampaignComparisonChart,
  RecruitmentFunnelChart,
  ScoreDistributionChart,
  SelectionOfferBreakdownChart,
} from '@/components/analytics/AnalyticsCharts';
import { FairnessBiasAuditTab } from '@/components/analytics/FairnessBiasAuditTab';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import { fetchCompanyAnalyticsSnapshot } from '@/services/analyticsService';
import type { CompanyAnalyticsSnapshot } from '@/types/analytics';
import {
  buildAnalyticsCsv,
  buildRecruitmentSummaryMarkdown,
  triggerFileDownload,
} from '@/utils/analyticsExport';

interface CompanyAnalyticsPageProps {
  embedded?: boolean;
}

const STAT_LABEL_BASE = 'text-[11px] font-medium text-text-muted';
const STAT_VALUE_BASE = 'mt-1 font-display text-2xl font-bold text-text-main';

export const CompanyAnalyticsPage: React.FC<CompanyAnalyticsPageProps> = ({ embedded = false }) => {
  const { pushToast } = useToast();

  const [campaignId, setCampaignId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [snapshot, setSnapshot] = useState<CompanyAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState<'overview' | 'bias_audit'>('overview');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCompanyAnalyticsSnapshot({
      campaignId: campaignId || null,
      startDate: startDate || null,
      endDate: endDate || null,
    });
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.message);
      return;
    }
    setSnapshot(res.data);
  }, [campaignId, startDate, endDate]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const applyDatePreset = (days: number | null) => {
    if (days === null) {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const handleExportCsv = () => {
    if (!snapshot) return;
    const csv = buildAnalyticsCsv(snapshot);
    const slug = snapshot.filters.campaign_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'all-campaigns';
    triggerFileDownload(
      `meritiq-analytics-${slug}-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    pushToast({
      title: 'CSV Exported',
      description: `Downloaded recruitment analytics for ${snapshot.filters.campaign_name}.`,
      variant: 'success',
    });
  };

  const handleDownloadSummary = () => {
    if (!snapshot) return;
    const md = buildRecruitmentSummaryMarkdown(snapshot);
    const slug = snapshot.filters.campaign_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'all-campaigns';
    triggerFileDownload(
      `meritiq-recruitment-summary-${slug}-${new Date().toISOString().slice(0, 10)}.md`,
      md,
      'text/markdown;charset=utf-8;'
    );
    pushToast({
      title: 'Summary Downloaded',
      description: 'Saved aggregate recruitment summary report (zero applicant PII).',
      variant: 'success',
    });
  };

  const outerClass = embedded
    ? 'space-y-6'
    : 'min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28';

  const innerClass = embedded ? 'space-y-6' : 'mx-auto max-w-7xl space-y-6';

  if (loading && !snapshot) {
    return (
      <div className={outerClass}>
        <div className={innerClass}>
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={outerClass}>
        <div className={innerClass}>
          <EmptyState
            icon={<BarChart3 className="h-7 w-7" />}
            title="Analytics Unavailable"
            description={error}
            action={
              <button
                type="button"
                onClick={() => void loadAnalytics()}
                className="rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                Retry
              </button>
            }
          />
        </div>
      </div>
    );
  }

  if (!snapshot) return null;

  const { kpis, candidate_insights: ci } = snapshot;

  return (
    <div className={outerClass}>
      <div className={innerClass}>
        {/* Header & Exports */}
        <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1 font-mono text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Blind Analytics • No PII
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-text-main">
                Hiring Analytics
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                <strong className="text-text-main">{snapshot.company.company_name}</strong> •{' '}
                <strong className="text-text-main">{snapshot.filters.campaign_name}</strong>
                {(startDate || endDate) && (
                  <span>
                    {' '}
                    ({startDate || 'Beginning'} to {endDate || 'Present'})
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAnalytics()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3.5 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Summary</span>
              </button>
            </div>
          </div>

          {/* Additive FH-4 View Switcher: Existing Analytics untouched | Fairness & Bias Audit */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-subtle/10 pt-4">
            <button
              type="button"
              onClick={() => setActiveAnalyticsTab('overview')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeAnalyticsTab === 'overview'
                  ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                  : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Recruitment Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveAnalyticsTab('bias_audit')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeAnalyticsTab === 'bias_audit'
                  ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                  : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Fairness &amp; Bias Audit (0.98 DI • RP-4)</span>
            </button>
          </div>

          {activeAnalyticsTab === 'overview' && (
            <>
              {/* Campaign & Date Range Filters */}
              <div className="mt-4 grid gap-3 border-t border-line-subtle/10 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-text-muted">
                Hiring Campaign
              </label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
              >
                <option value="">All Campaigns ({snapshot.campaigns.length})</option>
                {snapshot.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.job_title} ({c.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-text-muted">
                Applied From
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-text-muted">
                Applied To
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyDatePreset(30)}
                  className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-[11px] text-text-muted hover:text-text-main"
                >
                  30d
                </button>
                <button
                  type="button"
                  onClick={() => applyDatePreset(90)}
                  className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-[11px] text-text-muted hover:text-text-main"
                >
                  90d
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCampaignId('');
                    applyDatePreset(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-[11px] text-text-muted hover:text-text-main"
                >
                  <CalendarRange className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          {snapshot.partialTablesNotice && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{snapshot.partialTablesNotice}</span>
            </div>
          )}

          {ci.mock_evaluated_count > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 p-3 text-xs text-text-main">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
              <span>
                {ci.mock_evaluated_count} of {ci.evaluated_count} evaluated submissions were scored in{' '}
                <strong>Mock/Demo AI mode</strong> without a live LLM provider.
              </span>
            </div>
          )}
            </>
          )}
        </div>

        {activeAnalyticsTab === 'bias_audit' ? (
          <FairnessBiasAuditTab />
        ) : (
          <>
        {/* 8 Key Recruitment Metric Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Total Hiring Campaigns</span>
              <Megaphone className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.total_campaigns}</p>
            <p className="mt-1 text-[11px] text-text-muted">Drafts: {kpis.draft_campaigns}</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Active / Closed Campaigns</span>
              <Briefcase className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            </div>
            <p className={STAT_VALUE_BASE}>
              {kpis.active_campaigns} <span className="text-sm font-normal text-text-muted">/ {kpis.closed_campaigns}</span>
            </p>
            <p className="mt-1 text-[11px] text-text-muted">Published vs closed roles</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Applications Received</span>
              <Users className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.applications_received}</p>
            <p className="mt-1 text-[11px] text-text-muted">Unique anonymous applicants</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Assignments Submitted</span>
              <ClipboardCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.assignments_submitted}</p>
            <p className="mt-1 text-[11px] text-text-muted">Under eval: {kpis.under_evaluation}</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Candidates Shortlisted</span>
              <CheckCircle2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.candidates_shortlisted}</p>
            <p className="mt-1 text-[11px] text-text-muted">Blind shortlist stage</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Interviews Completed</span>
              <Activity className="h-4 w-4 text-emerald-400" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.interviews_completed}</p>
            <p className="mt-1 text-[11px] text-text-muted">Feedback recorded or finished</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Candidates Selected</span>
              <Award className="h-4 w-4 text-emerald-400" />
            </div>
            <p className={STAT_VALUE_BASE}>{kpis.candidates_selected}</p>
            <p className="mt-1 text-[11px] text-text-muted">Waitlisted: {kpis.waitlisted_count}</p>
          </div>

          <div className="glass-panel rounded-2xl p-4 shadow-glass">
            <div className="flex items-center justify-between">
              <span className={STAT_LABEL_BASE}>Offers Accepted / Declined</span>
              <CheckCircle2 className="h-4 w-4 text-[#A8FFCB]" />
            </div>
            <p className={STAT_VALUE_BASE}>
              {kpis.offers_accepted} <span className="text-sm font-normal text-text-muted">/ {kpis.offers_declined}</span>
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              {kpis.offers_sent + kpis.offers_drafted > 0
                ? `Sent: ${kpis.offers_sent} • Drafted: ${kpis.offers_drafted}`
                : 'No active offer records'}
            </p>
          </div>
        </div>

        {/* Visual Charts Row 1: Funnel + Applications Over Time */}
        <div className="grid gap-6 lg:grid-cols-2">
          <RecruitmentFunnelChart stages={snapshot.funnel} />
          <ApplicationsOverTimeChart points={snapshot.applications_over_time} />
        </div>

        {/* Visual Charts Row 2: Score Distribution + Selection & Offer Breakdown */}
        <div className="grid gap-6 lg:grid-cols-2">
          <ScoreDistributionChart
            buckets={snapshot.score_distribution}
            avgOverall={ci.avg_overall_score}
            evaluatedCount={ci.evaluated_count}
          />
          <SelectionOfferBreakdownChart breakdown={snapshot.decision_offer_breakdown} />
        </div>

        {/* Campaign Comparison Chart */}
        <CampaignComparisonChart rows={snapshot.campaign_performance} />

        {/* Campaign Performance Table */}
        <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
          <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
            Campaign Performance Breakdown
          </h3>
          {snapshot.campaign_performance.length === 0 ? (
            <p className="mt-3 text-xs text-text-muted">
              No campaigns match the current filter selection.
            </p>
          ) : (
            <div className="glass-table-shell mt-4 overflow-x-auto rounded-2xl">
              <table className="glass-table w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line-subtle/15 text-[11px] text-text-muted">
                    <th className="py-3 pl-4 pr-3 font-semibold">Campaign</th>
                    <th className="py-3 px-2 font-semibold">Applicants</th>
                    <th className="py-3 px-2 font-semibold">App Completion</th>
                    <th className="py-3 px-2 font-semibold">Submission Rate</th>
                    <th className="py-3 px-2 font-semibold">Avg Score</th>
                    <th className="py-3 px-2 font-semibold">Shortlist Rate</th>
                    <th className="py-3 px-2 font-semibold">Interview Rate</th>
                    <th className="py-3 px-2 font-semibold">Selection Rate</th>
                    <th className="py-3 pl-2 pr-4 font-semibold">Time Taken</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle/10">
                  {snapshot.campaign_performance.map((row) => (
                    <tr key={row.campaign_id}>
                      <td className="py-3 pl-4 pr-3">
                        <p className="font-semibold text-text-main">{row.job_title}</p>
                        <p className="text-[11px] text-text-muted">
                          {row.department || 'General'} • {row.status}
                        </p>
                      </td>
                      <td className="py-3 px-2 font-mono text-text-main">{row.applicants_count}</td>
                      <td className="py-3 px-2 font-mono text-text-main">{row.application_completion_rate}%</td>
                      <td className="py-3 px-2 font-mono text-text-main">{row.assignment_submission_rate}%</td>
                      <td className="py-3 px-2 font-mono text-text-main">
                        {row.average_assignment_score !== null ? `${row.average_assignment_score}/100` : 'N/A'}
                      </td>
                      <td className="py-3 px-2 font-mono text-text-main">{row.shortlisting_rate}%</td>
                      <td className="py-3 px-2 font-mono text-text-main">
                        {row.interview_completion_rate !== null ? `${row.interview_completion_rate}%` : 'N/A'}
                      </td>
                      <td className="py-3 px-2 font-mono text-lime-700 dark:text-[#C8FF2E]">
                        {row.final_selection_rate}%
                      </td>
                      <td className="py-3 pl-2 pr-4 text-[11px] text-text-muted">{row.recruitment_time_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Candidate Performance Insights & Interview Rubric Trends */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Evaluation Averages & Top Skills */}
          <div className="glass-panel rounded-3xl p-5 shadow-glass space-y-4 sm:p-6">
            <h3 className="font-display text-base font-bold text-text-main">
              Evaluation Averages &amp; Skills
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-bg-inset p-3">
                <p className="text-[11px] text-text-muted">Overall Avg</p>
                <p className="mt-1 font-mono text-base font-bold text-text-main">
                  {ci.avg_overall_score ?? 'N/A'}
                </p>
              </div>
              <div className="rounded-xl bg-bg-inset p-3">
                <p className="text-[11px] text-text-muted">Technical Avg</p>
                <p className="mt-1 font-mono text-base font-bold text-text-main">
                  {ci.avg_technical_score ?? 'N/A'}
                </p>
              </div>
              <div className="rounded-xl bg-bg-inset p-3">
                <p className="text-[11px] text-text-muted">Problem-Solving</p>
                <p className="mt-1 font-mono text-base font-bold text-text-main">
                  {ci.avg_problem_solving_score ?? 'N/A'}
                </p>
              </div>
              <div className="rounded-xl bg-bg-inset p-3">
                <p className="text-[11px] text-text-muted">Completeness</p>
                <p className="mt-1 font-mono text-base font-bold text-text-main">
                  {ci.avg_completeness_score ?? 'N/A'}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-text-main">
                Most Commonly Demonstrated Skills
              </p>
              {ci.top_demonstrated_skills.length === 0 ? (
                <p className="text-[11px] text-text-muted">
                  No demonstrated skill signals aggregated yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {ci.top_demonstrated_skills.map((item) => (
                    <span
                      key={item.skill}
                      className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-700 dark:text-[#A8FFCB]"
                    >
                      {item.skill} ({item.count})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Observed Skill Gaps */}
          <div className="glass-panel rounded-3xl p-5 shadow-glass space-y-4 sm:p-6">
            <h3 className="font-display text-base font-bold text-text-main">
              Observed Skill Gaps
            </h3>
            {ci.observed_skill_gaps.length === 0 ? (
              <p className="text-xs text-text-muted">
                No missing-skill gaps observed in evaluated submissions yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {ci.observed_skill_gaps.map((gap) => {
                  const maxGap = Math.max(1, ci.observed_skill_gaps[0]?.count ?? 1);
                  return (
                    <div key={gap.skill} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-main">{gap.skill}</span>
                        <span className="font-mono text-text-muted">{gap.count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-bg-inset">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${Math.round((gap.count / maxGap) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interview Evaluation Trends */}
          <div className="glass-panel rounded-3xl p-5 shadow-glass space-y-4 sm:p-6">
            <h3 className="font-display text-base font-bold text-text-main">
              Interview Rubric Trends (1–5)
            </h3>
            {ci.interview_trends.feedback_count === 0 ? (
              <p className="text-xs text-text-muted">
                No interview rubric feedback recorded for this scope yet.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {[
                  ['Technical Knowledge', ci.interview_trends.avg_technical_knowledge],
                  ['Problem Solving', ci.interview_trends.avg_problem_solving],
                  ['Role-Specific Skills', ci.interview_trends.avg_role_specific_skills],
                  ['Job Communication', ci.interview_trends.avg_job_relevant_communication],
                  ['Overall Assessment', ci.interview_trends.avg_overall_assessment],
                ].map(([label, val]) => (
                  <div key={String(label)} className="flex items-center justify-between rounded-xl bg-bg-inset px-3 py-2">
                    <span className="text-text-muted">{label}</span>
                    <strong className="font-mono text-text-main">{val ?? 'N/A'} / 5</strong>
                  </div>
                ))}
                <p className="pt-1 text-[11px] text-text-muted">
                  Recommendations ({ci.interview_trends.feedback_count}): Strong Select={ci.interview_trends.recommendations.strong_select}, Select={ci.interview_trends.recommendations.select}, Hold={ci.interview_trends.recommendations.hold}, Not Selected={ci.interview_trends.recommendations.not_selected}
                </p>
              </div>
            )}
          </div>
        </div>
          </>
        )}

      </div>
    </div>
  );
};

export default CompanyAnalyticsPage;
