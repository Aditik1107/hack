import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Columns2,
  Flag,
  History,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import {
  CodeEvidenceDrawer,
  type CodeEvidencePayload,
} from '@/components/evaluations/CodeEvidenceDrawer';
import { useToast } from '@/components/ui/ToastProvider';
import { resolveCodeEvidencePayload } from '@/utils/codeEvidenceBuilder';
import { buildBlindSnapshotData, buildShortlistProposal } from '@/utils/shortlistEngine';
import {
  fetchCampaignRankingConfig,
  fetchRankedCandidates,
  fetchRankingAuditLogs,
  finalizeBlindShortlist,
  lockCampaignShortlist,
  markCandidateForAdditionalReview,
  saveCampaignRankingConfig,
  triggerServerRecalculateRankings,
  validateConfigWeightsClient,
} from '@/services/rankingService';
import type { CompanyCampaignBundle } from '@/types/campaign';
import {
  DEFAULT_RANKING_WEIGHTS,
  TIE_BREAKER_LABELS,
  type CampaignRankingConfig,
  type RankedCandidateItem,
  type RankingAuditLogItem,
  type RankingEvaluationStatus,
} from '@/types/ranking';

interface CompanyRankingDashboardProps {
  campaigns: CompanyCampaignBundle[];
  initialFocusShortlist?: boolean;
  onRefreshDashboard?: () => Promise<void> | void;
}

const EVAL_STATUS_BADGE: Record<RankingEvaluationStatus, string> = {
  complete: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]',
  provisional: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  needs_review: 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  pending: 'border-line-subtle/20 bg-bg-inset text-text-muted',
};

type SortField = 'ranking_position' | 'overall_score' | 'assignment_score' | 'question_performance_score';

export function CompanyRankingDashboard({
  campaigns,
  initialFocusShortlist = false,
  onRefreshDashboard,
}: CompanyRankingDashboardProps) {
  const { pushToast } = useToast();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    () => campaigns[0]?.campaign.id ?? ''
  );
  const [config, setConfig] = useState<CampaignRankingConfig | null>(null);
  const [rankings, setRankings] = useState<RankedCandidateItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<RankingAuditLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [searchAnon, setSearchAnon] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RankingEvaluationStatus>('all');
  const [sortBy, setSortBy] = useState<SortField>('ranking_position');

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const [shortlistSelectedIds, setShortlistSelectedIds] = useState<string[]>([]);
  const [shortlistPanelOpen, setShortlistPanelOpen] = useState(initialFocusShortlist);
  const [confirmationNote, setConfirmationNote] = useState('');
  const [finalizingShortlist, setFinalizingShortlist] = useState(false);
  const [inspectCandidate, setInspectCandidate] = useState<RankedCandidateItem | null>(null);
  const [evidencePayload, setEvidencePayload] = useState<CodeEvidencePayload | null>(null);
  const [loadingEvidenceId, setLoadingEvidenceId] = useState<string | null>(null);

  const handleOpenCodeEvidence = async (candidate: RankedCandidateItem) => {
    setLoadingEvidenceId(candidate.application_id);
    const sb = candidate.score_breakdown;
    const payload = await resolveCodeEvidencePayload({
      applicationId: candidate.application_id,
      blindId: candidate.anonymous_applicant_id,
      roleTitle: activeCampaign?.job_title ?? 'Blind Technical Evaluation',
      overallScore: candidate.overall_score,
      technicalScore: sb?.technical_skill_score ?? null,
      problemSolvingScore: sb?.problem_solving_score ?? null,
      completenessScore: sb?.assignment_score ?? null,
      questionScore: sb?.question_performance_score ?? null,
      evidenceHighlights: sb?.evidence_highlights ?? [],
      needsReview: candidate.evaluation_status === 'needs_review',
    });
    setLoadingEvidenceId(null);
    setEvidencePayload(payload);
  };

  useEffect(() => {
    if (!selectedCampaignId && campaigns.length > 0) {
      setSelectedCampaignId(campaigns[0].campaign.id);
    }
  }, [campaigns, selectedCampaignId]);

  useEffect(() => {
    setShortlistPanelOpen(initialFocusShortlist);
  }, [initialFocusShortlist]);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.campaign.id === selectedCampaignId)?.campaign ?? null,
    [campaigns, selectedCampaignId]
  );

  const loadRankingWorkspace = useCallback(async () => {
    if (!selectedCampaignId) return;
    setLoading(true);
    setError(null);

    const [cfgRes, rankRes, logRes] = await Promise.all([
      fetchCampaignRankingConfig(selectedCampaignId, {
        minScore: activeCampaign?.min_qualifying_score,
        maxShortlist: activeCampaign?.max_shortlist_size,
      }),
      fetchRankedCandidates(selectedCampaignId),
      fetchRankingAuditLogs(selectedCampaignId),
    ]);

    setLoading(false);

    if (!cfgRes.ok || !cfgRes.data) {
      setError(cfgRes.message);
    } else {
      setConfig(cfgRes.data);
    }

    if (!rankRes.ok || !rankRes.data) {
      setError(rankRes.message);
    } else {
      setRankings(rankRes.data);
      // Pre-populate proposed shortlist candidates respecting max_shortlist_size
      const alreadyShortlisted = rankRes.data
        .filter((r) => r.shortlist_status === 'approved' || r.shortlist_status === 'locked')
        .map((r) => r.application_id);
      if (alreadyShortlisted.length > 0) {
        setShortlistSelectedIds(alreadyShortlisted);
      } else {
        const maxCap = cfgRes.data?.maximum_shortlist_size ?? activeCampaign?.max_shortlist_size ?? 10;
        const proposed = rankRes.data
          .filter((r) => r.score_breakdown?.shortlist_eligible)
          .slice(0, maxCap)
          .map((r) => r.application_id);
        setShortlistSelectedIds(proposed);
      }
    }

    if (logRes.ok && logRes.data) {
      setAuditLogs(logRes.data);
    }
  }, [selectedCampaignId, activeCampaign]);

  useEffect(() => {
    void loadRankingWorkspace();
  }, [loadRankingWorkspace]);

  const handleRecalculate = async (reason = 'manual_recalculate') => {
    if (!selectedCampaignId) return;
    setRecalculating(true);
    const res = await triggerServerRecalculateRankings(selectedCampaignId, reason);
    setRecalculating(false);

    if (!res.ok) {
      pushToast({ title: 'Recalculation failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({ title: 'Rankings updated', description: res.message, variant: 'success' });
    await loadRankingWorkspace();
  };

  const weightValidation = useMemo(() => {
    if (!config) return { valid: true, total: 100 };
    return validateConfigWeightsClient(config);
  }, [config]);

  const handleSaveConfigAndRecalculate = async () => {
    if (!config) return;
    if (!weightValidation.valid) {
      pushToast({
        title: 'Invalid weights',
        description: weightValidation.message ?? 'Weights must equal 100%.',
        variant: 'warning',
      });
      return;
    }

    setSavingConfig(true);
    const saveRes = await saveCampaignRankingConfig(config);
    setSavingConfig(false);

    if (!saveRes.ok || !saveRes.data) {
      pushToast({ title: 'Config save failed', description: saveRes.message, variant: 'warning' });
      return;
    }

    setConfig(saveRes.data);
    pushToast({ title: 'Config version saved', description: saveRes.message, variant: 'success' });
    await handleRecalculate('config_updated');
  };

  const moveTieBreaker = (idx: number, direction: -1 | 1) => {
    if (!config) return;
    const target = idx + direction;
    if (target < 0 || target >= config.tie_breaker_order.length) return;
    const copy = [...config.tie_breaker_order];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setConfig({ ...config, tie_breaker_order: copy });
  };

  const handleFlagAdditionalReview = async (candidate: RankedCandidateItem) => {
    const res = await markCandidateForAdditionalReview(
      candidate.application_id,
      candidate.campaign_id
    );
    if (!res.ok) {
      pushToast({ title: 'Flag failed', description: res.message, variant: 'warning' });
      return;
    }
    pushToast({
      title: 'Flagged for human review',
      description: `${candidate.anonymous_applicant_id} marked for additional technical verification.`,
      variant: 'info',
    });
    await loadRankingWorkspace();
  };

  const toggleCompare = (appId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= 4) {
        pushToast({ title: 'Compare limit reached', description: 'Compare up to 4 candidates at once.', variant: 'info' });
        return prev;
      }
      return [...prev, appId];
    });
  };

  const toggleShortlistCandidate = (appId: string) => {
    const maxCap = config?.maximum_shortlist_size ?? 10;
    setShortlistSelectedIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= maxCap) {
        pushToast({
          title: 'Shortlist cap reached',
          description: `Maximum shortlist size is ${maxCap}. Adjust config or deselect another candidate.`,
          variant: 'warning',
        });
        return prev;
      }
      return [...prev, appId];
    });
  };

  const handleFinalizeShortlist = async (lockShortlist: boolean) => {
    if (!selectedCampaignId) return;
    setFinalizingShortlist(true);

    let res;
    if (lockShortlist && config) {
      const proposal = buildShortlistProposal(rankings, config);
      const snapshotData = buildBlindSnapshotData(shortlistSelectedIds, proposal, config);
      res = await lockCampaignShortlist(
        selectedCampaignId,
        shortlistSelectedIds,
        confirmationNote,
        snapshotData
      );
    } else {
      res = await finalizeBlindShortlist(
        selectedCampaignId,
        shortlistSelectedIds,
        confirmationNote,
        false
      );
    }
    setFinalizingShortlist(false);

    if (!res.ok) {
      pushToast({ title: 'Shortlist update failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: lockShortlist ? 'Blind shortlist locked' : 'Shortlist approved',
      description: res.message,
      variant: 'success',
    });
    await loadRankingWorkspace();
    await onRefreshDashboard?.();
  };

  const filteredRankings = useMemo(() => {
    const q = searchAnon.trim().toLowerCase();
    const list = rankings.filter((r) => {
      if (q && !r.anonymous_applicant_id.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && r.evaluation_status !== statusFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'ranking_position') {
        if (a.ranking_position === null && b.ranking_position === null) return 0;
        if (a.ranking_position === null) return 1;
        if (b.ranking_position === null) return -1;
        return a.ranking_position - b.ranking_position;
      }
      if (sortBy === 'overall_score') {
        return (b.overall_score ?? -1) - (a.overall_score ?? -1);
      }
      const aSub = a.score_breakdown?.[sortBy] ?? -1;
      const bSub = b.score_breakdown?.[sortBy] ?? -1;
      return Number(bSub) - Number(aSub);
    });

    return list;
  }, [rankings, searchAnon, statusFilter, sortBy]);

  const compareCandidates = useMemo(
    () => rankings.filter((r) => compareIds.includes(r.application_id)),
    [rankings, compareIds]
  );

  const shortlistWarnings = useMemo(() => {
    const selectedRows = rankings.filter((r) => shortlistSelectedIds.includes(r.application_id));
    const incompleteCount = selectedRows.filter((r) => r.score_breakdown?.is_provisional).length;
    const unresolvedReviewCount = selectedRows.filter(
      (r) => r.evaluation_status === 'needs_review'
    ).length;
    return { incompleteCount, unresolvedReviewCount };
  }, [rankings, shortlistSelectedIds]);

  const hasStaleRankings = rankings.some((r) => r.score_breakdown?.stale);

  if (campaigns.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-7 w-7" />}
        badge="No Campaigns"
        title="Create a Campaign First"
        description="Publish a campaign and evaluate submissions to see blind rankings here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              Blind Rankings
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Candidate Rankings
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Ranked by skills, assignments, and verification—never names or colleges.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Identity Masked
            </span>
            {config && (
              <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-3 py-1 font-mono text-[11px] text-text-muted">
                Config v{config.config_version}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
            >
              {campaigns.map((c) => (
                <option key={c.campaign.id} value={c.campaign.id}>
                  {c.campaign.job_title} ({c.campaign.status})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowConfigPanel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Weights &amp; Shortlist Rules</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAuditModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
            >
              <History className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Audit Log ({auditLogs.length})</span>
            </button>

            <Link
              to="/reviewer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 transition hover:border-amber-500/60 dark:text-amber-300"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Human Review Queue</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {compareIds.length >= 2 && (
              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Compare ({compareIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShortlistPanelOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-[#A8FFCB]"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>Shortlist Approval ({shortlistSelectedIds.length})</span>
            </button>

            <MagneticButton
              variant="primary"
              onClick={() => void handleRecalculate('manual_recalculate')}
              disabled={recalculating}
            >
              {recalculating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>{recalculating ? 'Calculating...' : 'Recalculate Rankings'}</span>
            </MagneticButton>
          </div>
        </div>

        {hasStaleRankings && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-200">
            <span>
              New evaluation or question verification updates detected since the last ranking snapshot.
            </span>
            <button
              type="button"
              onClick={() => void handleRecalculate('evaluation_updated')}
              className="font-semibold underline"
            >
              Recalculate now
            </button>
          </div>
        )}
      </div>

      {/* Configurable Weights & Tie-Breaker Panel */}
      {showConfigPanel && config && (
        <div className="glass-panel rounded-3xl border border-lime-600/35 dark:border-[#C8FF2E]/35 p-6 shadow-glass space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-text-main">
                Campaign Scoring Weights &amp; Shortlist Rules (v{config.config_version})
              </h3>
              <p className="text-xs text-text-muted">
                Weights must total 100%. Unfinished evaluations stay provisional.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                weightValidation.valid
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]'
                  : 'bg-rose-500/15 text-rose-500 dark:text-rose-300'
              }`}
            >
              Total Weight: {weightValidation.total}%
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                ['assignment_weight', 'Assignment Perf. (%)'],
                ['technical_skill_weight', 'Technical Skills (%)'],
                ['problem_solving_weight', 'Problem Solving (%)'],
                ['question_performance_weight', 'Questions Perf. (%)'],
                ['skill_match_weight', 'Skill Match (%)'],
              ] as [keyof CampaignRankingConfig, string][]
            ).map(([field, label]) => (
              <div key={field} className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3">
                <label className="block text-[11px] font-semibold text-text-muted">{label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={Number(config[field] ?? 0)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      [field]: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-line-subtle/15 bg-transparent px-2.5 py-1.5 font-mono text-sm font-bold text-text-main"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
              <label className="block text-xs font-semibold text-text-main">
                Minimum Qualifying Score (0 - 100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={config.minimum_qualifying_score}
                onChange={(e) =>
                  setConfig({ ...config, minimum_qualifying_score: Number(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-lg border border-line-subtle/15 bg-transparent px-3 py-1.5 text-sm text-text-main"
              />
            </div>

            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
              <label className="block text-xs font-semibold text-text-main">
                Maximum Shortlist Size
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={config.maximum_shortlist_size}
                onChange={(e) =>
                  setConfig({ ...config, maximum_shortlist_size: Number(e.target.value) || 1 })
                }
                className="mt-1.5 w-full rounded-lg border border-line-subtle/15 bg-transparent px-3 py-1.5 text-sm text-text-main"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5 text-xs">
              <input
                type="checkbox"
                checked={config.require_evaluation_completion}
                onChange={(e) =>
                  setConfig({ ...config, require_evaluation_completion: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
              />
              <div>
                <p className="font-semibold text-text-main">Require Full Evaluation Completion</p>
                <p className="mt-0.5 text-text-muted">
                  Flag candidates with pending question reviews before shortlisting.
                </p>
              </div>
            </label>
          </div>

          {/* Tie-breaker priority order */}
          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2">
            <p className="text-xs font-semibold text-text-main">
              Tie-Breaking Priority Order (Job-Relevant Criteria)
            </p>
            <div className="space-y-1.5">
              {config.tie_breaker_order.map((key, idx) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-line-subtle/10 bg-bg-inset px-3 py-1.5 text-xs"
                >
                  <span className="text-text-main">
                    <strong>#{idx + 1}</strong> {TIE_BREAKER_LABELS[key] ?? key}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTieBreaker(idx, -1)}
                      className="rounded p-1 text-text-muted hover:text-text-main disabled:opacity-30"
                      aria-label="Move tie-breaker up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.tie_breaker_order.length - 1}
                      onClick={() => moveTieBreaker(idx, 1)}
                      className="rounded p-1 text-text-muted hover:text-text-main disabled:opacity-30"
                      aria-label="Move tie-breaker down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  ...DEFAULT_RANKING_WEIGHTS,
                })
              }
              className="text-xs font-semibold text-text-muted hover:text-text-main"
            >
              Reset Default Weights (35 / 25 / 15 / 15 / 10)
            </button>

            <button
              type="button"
              disabled={!weightValidation.valid || savingConfig}
              onClick={() => void handleSaveConfigAndRecalculate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-40"
            >
              {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Rules &amp; Recalculate</span>
            </button>
          </div>
        </div>
      )}

      {/* Human-Approved Shortlist Finalization Drawer */}
      {shortlistPanelOpen && config && (
        <div className="glass-panel rounded-3xl border border-emerald-500/35 bg-emerald-500/5 p-6 shadow-glass space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-text-main">
                Proposed Blind Shortlist ({shortlistSelectedIds.length} / {config.maximum_shortlist_size} max)
              </h3>
              <p className="mt-0.5 text-xs text-text-muted">
                Min score: {config.minimum_qualifying_score}/100. Human approval required—no auto-rejections.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
              <Lock className="h-3.5 w-3.5" />
              Identities Stay Masked Until Reveal Phase
            </span>
          </div>

          {(shortlistWarnings.incompleteCount > 0 || shortlistWarnings.unresolvedReviewCount > 0) && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Pre-Finalization Verification Check
              </div>
              <p className="mt-1">
                {shortlistWarnings.incompleteCount} selected candidate(s) still have provisional/incomplete evaluations, and{' '}
                {shortlistWarnings.unresolvedReviewCount} candidate(s) have unresolved reviewer clarification flags. Review carefully before locking.
              </p>
            </div>
          )}

          <textarea
            rows={2}
            value={confirmationNote}
            onChange={(e) => setConfirmationNote(e.target.value)}
            placeholder="Human approval justification / shortlist confirmation notes..."
            className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-xs text-text-main placeholder:text-text-muted"
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={finalizingShortlist || shortlistSelectedIds.length === 0}
              onClick={() => void handleFinalizeShortlist(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-[#A8FFCB] disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Approve Proposed Shortlist</span>
            </button>
            <button
              type="button"
              disabled={finalizingShortlist || shortlistSelectedIds.length === 0}
              onClick={() => void handleFinalizeShortlist(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-40"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Approve &amp; Lock Blind Shortlist</span>
            </button>
          </div>
        </div>
      )}

      {/* Search, Filter & Sort Controls */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={searchAnon}
            onChange={(e) => setSearchAnon(e.target.value)}
            placeholder="Search by anonymous candidate ID (e.g. MI-8A12...)"
            className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset py-2.5 pr-3 pl-10 text-xs text-text-main placeholder:text-text-muted"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | RankingEvaluationStatus)}
            className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main"
          >
            <option value="all">All Evaluation States ({rankings.length})</option>
            <option value="complete">Complete Evaluations Only</option>
            <option value="provisional">Provisional / Incomplete</option>
            <option value="needs_review">Needs Human Review</option>
            <option value="pending">Pending Evaluation</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortField)}
            className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main"
          >
            <option value="ranking_position">Sort: Official Rank</option>
            <option value="overall_score">Sort: Overall Score</option>
            <option value="assignment_score">Sort: Assignment Score</option>
            <option value="question_performance_score">Sort: Question Score</option>
          </select>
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
          <span>Loading candidate rankings...</span>
        </div>
      ) : filteredRankings.length === 0 ? (
        <EmptyState
          icon={<Award className="h-7 w-7" />}
          badge="No Ranked Snapshot Yet"
          title="No Rankings Calculated Yet"
          description="Click Recalculate Rankings to score applicants in this campaign."
          action={
            <MagneticButton variant="primary" onClick={() => void handleRecalculate('initial_run')}>
              <RefreshCw className="h-4 w-4" />
              <span>Run Ranking Engine</span>
            </MagneticButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredRankings.map((item) => {
            const sb = item.score_breakdown;
            const isShortlisted = shortlistSelectedIds.includes(item.application_id);
            const isCompared = compareIds.includes(item.application_id);

            return (
              <div
                key={item.application_id}
                className="glass-panel rounded-3xl p-5 shadow-glass space-y-4 transition hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    {/* Rank Badge */}
                    <div
                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border font-mono ${
                        item.ranking_position === 1
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]'
                          : item.ranking_position !== null
                            ? 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main'
                            : 'border-line-subtle/15 bg-bg-inset text-text-muted'
                      }`}
                    >
                      <span className="text-[10px] uppercase">Rank</span>
                      <span className="text-base font-bold">
                        {item.ranking_position !== null ? `#${item.ranking_position}` : '—'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-text-main">
                          {item.anonymous_applicant_id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            EVAL_STATUS_BADGE[item.evaluation_status]
                          }`}
                        >
                          {item.evaluation_status.replace('_', ' ')}
                        </span>
                        {sb?.is_provisional && item.overall_score !== null && (
                          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                            Provisional ({sb.evaluation_completeness}% evaluated)
                          </span>
                        )}
                        {(item.shortlist_status === 'approved' || item.shortlist_status === 'locked') && (
                          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                            {item.shortlist_status === 'locked' ? 'Shortlist Locked' : 'Shortlisted'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-text-muted">
                        {item.explanation}
                      </p>
                    </div>
                  </div>

                  {/* Overall Score */}
                  <div className="text-right">
                    <p className="text-[11px] text-text-muted">Performance Score</p>
                    <p className="font-display text-3xl font-bold text-text-main">
                      {item.overall_score !== null ? item.overall_score : 'Pending'}
                      {item.overall_score !== null && (
                        <span className="text-sm font-normal text-text-muted">/100</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* 5-Factor Breakdown */}
                <div className="grid grid-cols-2 gap-2.5 border-t border-line-subtle/10 pt-3 sm:grid-cols-5 text-xs">
                  {(
                    [
                      ['Assignment', sb?.assignment_score, sb?.weights?.assignment_weight ?? 35],
                      ['Tech Skills', sb?.technical_skill_score, sb?.weights?.technical_skill_weight ?? 25],
                      ['Problem Solving', sb?.problem_solving_score, sb?.weights?.problem_solving_weight ?? 15],
                      ['Questions', sb?.question_performance_score, sb?.weights?.question_performance_weight ?? 15],
                      ['Skill Match', sb?.skill_match_score, sb?.weights?.skill_match_weight ?? 10],
                    ] as [string, number | null | undefined, number][]
                  ).map(([label, score, w]) => (
                    <div key={label} className="rounded-xl border border-line-subtle/10 bg-bg-inset/70 p-2.5">
                      <div className="flex items-center justify-between text-[10px] text-text-muted">
                        <span>{label}</span>
                        <span>{w}%</span>
                      </div>
                      <p className="mt-1 font-mono text-sm font-bold text-text-main">
                        {score !== null && score !== undefined ? `${score}` : 'Pending'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle/10 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 text-xs font-semibold text-text-main">
                      <input
                        type="checkbox"
                        checked={isShortlisted}
                        onChange={() => toggleShortlistCandidate(item.application_id)}
                        className="accent-emerald-500"
                      />
                      <span>Select for Shortlist</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => toggleCompare(item.application_id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        isCompared
                          ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-800 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                      <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingEvidenceId === item.application_id}
                      onClick={() => void handleOpenCodeEvidence(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 bg-lime-500/10 px-3 py-1.5 text-xs font-semibold text-lime-800 transition hover:border-lime-600/75 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] disabled:opacity-50"
                    >
                      {loadingEvidenceId === item.application_id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Code2 className="h-3.5 w-3.5" />
                      )}
                      <span>View Code Evidence</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectCandidate(item)}
                      className="rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main"
                    >
                      Inspect Evidence &amp; Feedback
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleFlagAdditionalReview(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Flag Review</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Evidence Inspection Modal */}
      {inspectCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-line-subtle/10 pb-3">
              <div>
                <p className="font-mono text-xs text-lime-700 dark:text-[#C8FF2E]">
                  {inspectCandidate.anonymous_applicant_id} • Rank{' '}
                  {inspectCandidate.ranking_position ? `#${inspectCandidate.ranking_position}` : 'Pending'}
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold text-text-main">
                  Evidence &amp; Reviewer Feedback Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectCandidate(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5 text-text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                <p className="font-semibold text-text-main">Ranking Explanation</p>
                <p className="mt-1 text-text-muted">{inspectCandidate.explanation}</p>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                <p className="font-semibold text-text-main">Extracted Submission Evidence</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-text-muted">
                  {(inspectCandidate.score_breakdown?.evidence_highlights ?? []).length > 0 ? (
                    inspectCandidate.score_breakdown.evidence_highlights!.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))
                  ) : (
                    <li>No submission evidence highlights recorded yet.</li>
                  )}
                </ul>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                <p className="font-semibold text-text-main">Campaign Skill Match</p>
                <p className="mt-1 text-emerald-600 dark:text-[#A8FFCB]">
                  Matched:{' '}
                  {inspectCandidate.score_breakdown?.skill_match_details?.matched?.join(', ') ||
                    'None'}
                </p>
                <p className="mt-1 text-text-muted">
                  Missing / Unverified:{' '}
                  {inspectCandidate.score_breakdown?.skill_match_details?.missing?.join(', ') ||
                    'None'}
                </p>
              </div>

              {inspectCandidate.score_breakdown?.reviewer_feedback && (
                <div className="rounded-2xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 p-3.5">
                  <p className="font-semibold text-text-main">Human Reviewer Feedback</p>
                  <p className="mt-1 text-text-main">
                    Status:{' '}
                    {inspectCandidate.score_breakdown.reviewer_feedback.final_review_status} •
                    Score:{' '}
                    {inspectCandidate.score_breakdown.reviewer_feedback.reviewer_score ?? 'Unchanged'}
                  </p>
                  <p className="mt-1 text-text-muted">
                    {inspectCandidate.score_breakdown.reviewer_feedback.reviewer_notes ||
                      'No reviewer notes recorded.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {compareModalOpen && compareCandidates.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[88vh] w-full max-w-5xl overflow-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <h3 className="font-display text-lg font-bold text-text-main">
                Blind Competency Comparison ({compareCandidates.length} Candidates)
              </h3>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5 text-text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="glass-table-shell overflow-x-auto rounded-2xl">
              <table className="glass-table w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line-subtle/15 text-text-muted">
                    <th className="py-3 px-4">Metric (No PII)</th>
                    {compareCandidates.map((c) => (
                      <th key={c.application_id} className="py-3 px-4 font-mono font-bold text-text-main">
                        {c.anonymous_applicant_id} (#{c.ranking_position ?? '—'})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle/10">
                  {(
                    [
                      ['Overall Score', (c: RankedCandidateItem) => c.overall_score ?? 'Pending'],
                      ['Evaluation Completeness', (c: RankedCandidateItem) => `${c.score_breakdown?.evaluation_completeness ?? 0}%`],
                      ['Assignment Performance', (c: RankedCandidateItem) => c.score_breakdown?.assignment_score ?? 'Pending'],
                      ['Technical Skills', (c: RankedCandidateItem) => c.score_breakdown?.technical_skill_score ?? 'Pending'],
                      ['Problem Solving', (c: RankedCandidateItem) => c.score_breakdown?.problem_solving_score ?? 'Pending'],
                      ['Personalized Questions', (c: RankedCandidateItem) => c.score_breakdown?.question_performance_score ?? 'Pending'],
                      ['Campaign Skill Match', (c: RankedCandidateItem) => c.score_breakdown?.skill_match_score ?? 'N/A'],
                      ['Matched Skills', (c: RankedCandidateItem) => c.score_breakdown?.skill_match_details?.matched?.join(', ') || 'None'],
                    ] as [string, (c: RankedCandidateItem) => string | number][]
                  ).map(([label, getter]) => (
                    <tr key={label}>
                      <td className="py-2.5 px-4 font-semibold text-text-muted">{label}</td>
                      {compareCandidates.map((c) => (
                        <td key={`${label}-${c.application_id}`} className="py-2.5 px-4 text-text-main">
                          {getter(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Modal */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[82vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line-subtle/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <h3 className="font-display text-lg font-bold text-text-main">
                Ranking &amp; Shortlist Audit Trail
              </h3>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5 text-text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-text-muted">No ranking events logged yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">
                        {log.trigger_reason} (Config v{log.config_version})
                      </span>
                      <span className="text-[10px] text-text-muted">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-text-muted">
                      {JSON.stringify(log.summary)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* Additive Line-Level Code Evidence Drawer */}
      <CodeEvidenceDrawer
        open={Boolean(evidencePayload)}
        evidence={evidencePayload}
        onClose={() => setEvidencePayload(null)}
      />
    </div>
  );
}
