import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Columns2,
  FileCheck2,
  Flag,
  History,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  adminReopenLockedShortlist,
  fetchCampaignRankingConfig,
  fetchRankedCandidates,
  fetchShortlistAuditLogs,
  fetchShortlistSnapshots,
  lockCampaignShortlist,
  logShortlistAuditEvent,
  markCandidateForAdditionalReview,
  triggerServerRecalculateRankings,
} from '@/services/rankingService';
import type { CompanyCampaignBundle } from '@/types/campaign';
import {
  TIE_BREAKER_LABELS,
  type CampaignRankingConfig,
  type RankedCandidateItem,
  type ShortlistAuditLogItem,
  type ShortlistSnapshot,
} from '@/types/ranking';
import {
  buildBlindSnapshotData,
  buildShortlistProposal,
  type CandidateShortlistAssessment,
} from '@/utils/shortlistEngine';

interface BlindShortlistWorkspaceProps {
  campaigns: CompanyCampaignBundle[];
  onRefreshDashboard?: () => Promise<void> | void;
}

const CATEGORY_BADGE: Record<CandidateShortlistAssessment['category'], string> = {
  proposed_shortlist:
    'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]',
  eligible_reserve: 'border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 text-lime-800 dark:text-[#C8FF2E]',
  incomplete_evaluation:
    'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  needs_review: 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  below_threshold: 'border-line-subtle/20 bg-bg-inset text-text-muted',
};

export function BlindShortlistWorkspace({
  campaigns,
  onRefreshDashboard,
}: BlindShortlistWorkspaceProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    () => campaigns[0]?.campaign.id ?? ''
  );
  const [config, setConfig] = useState<CampaignRankingConfig | null>(null);
  const [rankings, setRankings] = useState<RankedCandidateItem[]>([]);
  const [snapshots, setSnapshots] = useState<ShortlistSnapshot[]>([]);
  const [auditLogs, setAuditLogs] = useState<ShortlistAuditLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'proposed' | 'excluded'>('proposed');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmationNote, setConfirmationNote] = useState('');
  const [humanApprovalChecked, setHumanApprovalChecked] = useState(false);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [locking, setLocking] = useState(false);

  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<CandidateShortlistAssessment | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  useEffect(() => {
    if (!selectedCampaignId && campaigns.length > 0) {
      setSelectedCampaignId(campaigns[0].campaign.id);
    }
  }, [campaigns, selectedCampaignId]);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.campaign.id === selectedCampaignId)?.campaign ?? null,
    [campaigns, selectedCampaignId]
  );

  const loadWorkspace = useCallback(async () => {
    if (!selectedCampaignId) return;
    setLoading(true);
    setError(null);

    const [cfgRes, rankRes, snapRes, auditRes] = await Promise.all([
      fetchCampaignRankingConfig(selectedCampaignId, {
        minScore: activeCampaign?.min_qualifying_score,
        maxShortlist: activeCampaign?.max_shortlist_size,
      }),
      fetchRankedCandidates(selectedCampaignId),
      fetchShortlistSnapshots(selectedCampaignId),
      fetchShortlistAuditLogs(selectedCampaignId),
    ]);

    setLoading(false);

    if (!cfgRes.ok || !cfgRes.data) setError(cfgRes.message);
    else setConfig(cfgRes.data);

    if (!rankRes.ok || !rankRes.data) setError(rankRes.message);
    else setRankings(rankRes.data);

    if (snapRes.ok && snapRes.data) setSnapshots(snapRes.data);
    if (auditRes.ok && auditRes.data) setAuditLogs(auditRes.data);
  }, [selectedCampaignId, activeCampaign]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const activeLockedSnapshot = useMemo(
    () => snapshots.find((s) => s.status === 'locked') ?? null,
    [snapshots]
  );

  const isLocked = Boolean(activeLockedSnapshot);

  const proposalSummary = useMemo(() => {
    if (!config) return null;
    return buildShortlistProposal(rankings, config);
  }, [rankings, config]);

  // Initialize selected shortlist IDs cleanly from locked snapshot or proposed top N
  useEffect(() => {
    if (activeLockedSnapshot?.snapshot_data?.selected_candidates) {
      setSelectedIds(
        activeLockedSnapshot.snapshot_data.selected_candidates.map((c) => c.application_id)
      );
      return;
    }
    const alreadyLocked = rankings
      .filter((r) => r.shortlist_status === 'locked' || r.shortlist_status === 'approved')
      .map((r) => r.application_id);
    if (alreadyLocked.length > 0) {
      setSelectedIds(alreadyLocked);
      return;
    }
    if (proposalSummary) {
      setSelectedIds(proposalSummary.proposed.map((p) => p.candidate.application_id));
    }
  }, [activeLockedSnapshot, rankings, proposalSummary]);

  const handleRecalculateAndPreview = async () => {
    if (!selectedCampaignId) return;
    setRecalculating(true);
    const res = await triggerServerRecalculateRankings(selectedCampaignId, 'shortlist_preview');
    setRecalculating(false);

    if (!res.ok) {
      pushToast({ title: 'Recalculation failed', description: res.message, variant: 'warning' });
      return;
    }

    await logShortlistAuditEvent(
      selectedCampaignId,
      'preview_generated',
      'Company refreshed server rankings for blind shortlist preview',
      {},
      { candidate_count: res.data?.count ?? 0 }
    );

    pushToast({ title: 'Shortlist preview updated', description: res.message, variant: 'success' });
    await loadWorkspace();
  };

  const toggleSelectCandidate = (appId: string) => {
    if (isLocked || !config) return;
    setSelectedIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= config.maximum_shortlist_size) {
        pushToast({
          title: 'Shortlist cap reached',
          description: `Maximum shortlist size is ${config.maximum_shortlist_size}. Deselect another candidate first.`,
          variant: 'warning',
        });
        return prev;
      }
      return [...prev, appId];
    });
  };

  const handleFlagReview = async (candidate: RankedCandidateItem) => {
    const res = await markCandidateForAdditionalReview(
      candidate.application_id,
      candidate.campaign_id
    );
    if (!res.ok) {
      pushToast({ title: 'Flag failed', description: res.message, variant: 'warning' });
      return;
    }
    await logShortlistAuditEvent(
      candidate.campaign_id,
      'candidate_flagged',
      `Flagged ${candidate.anonymous_applicant_id} for additional human review`,
      { previous_eval_status: candidate.evaluation_status },
      { new_eval_status: 'needs_review' }
    );
    pushToast({
      title: 'Flagged for human review',
      description: `${candidate.anonymous_applicant_id} marked for clarification.`,
      variant: 'info',
    });
    await loadWorkspace();
  };

  const toggleCompare = (appId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= 4) {
        pushToast({ title: 'Limit reached', description: 'Compare up to 4 candidates at once.', variant: 'info' });
        return prev;
      }
      return [...prev, appId];
    });
  };

  const handleConfirmLockShortlist = async () => {
    if (!config || !proposalSummary || !selectedCampaignId) return;
    if (!humanApprovalChecked) {
      pushToast({
        title: 'Human confirmation required',
        description: 'Check the human verification confirmation box before locking.',
        variant: 'warning',
      });
      return;
    }

    setLockModalOpen(false);
    setLocking(true);
    const snapshotPayload = buildBlindSnapshotData(selectedIds, proposalSummary, config);
    const res = await lockCampaignShortlist(
      selectedCampaignId,
      selectedIds,
      confirmationNote,
      snapshotPayload
    );
    setLocking(false);

    if (!res.ok) {
      pushToast({ title: 'Shortlist lock failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: 'Blind shortlist locked',
      description: res.message,
      variant: 'success',
    });
    setHumanApprovalChecked(false);
    await loadWorkspace();
    await onRefreshDashboard?.();
  };

  const handleAdministrativeReopen = async () => {
    if (!selectedCampaignId) return;
    if (reopenReason.trim().length < 10) {
      pushToast({
        title: 'Reason required',
        description: 'Enter at least 10 characters explaining why an administrative correction is needed.',
        variant: 'warning',
      });
      return;
    }

    setReopening(true);
    const res = await adminReopenLockedShortlist(selectedCampaignId, reopenReason);
    setReopening(false);

    if (!res.ok) {
      pushToast({ title: 'Correction failed', description: res.message, variant: 'warning' });
      return;
    }

    setReopenModalOpen(false);
    setReopenReason('');
    pushToast({ title: 'Shortlist reopened', description: res.message, variant: 'info' });
    await loadWorkspace();
    await onRefreshDashboard?.();
  };

  const compareCandidates = useMemo(
    () => rankings.filter((r) => compareIds.includes(r.application_id)),
    [rankings, compareIds]
  );

  const selectedUnresolvedWarnings = useMemo(() => {
    if (!proposalSummary) return { incomplete: 0, flagged: 0 };
    const selectedSet = new Set(selectedIds);
    const picked = proposalSummary.allAssessments.filter((a) =>
      selectedSet.has(a.candidate.application_id)
    );
    return {
      incomplete: picked.filter((p) => p.category === 'incomplete_evaluation').length,
      flagged: picked.filter((p) => p.category === 'needs_review').length,
    };
  }, [proposalSummary, selectedIds]);

  if (campaigns.length === 0) {
    return (
      <EmptyState
        icon={<FileCheck2 className="h-7 w-7" />}
        badge="No Campaigns"
        title="No Campaigns Yet"
        description="Publish a campaign and compute rankings to preview and lock your shortlist."
      />
    );
  }

  const displayedList =
    viewMode === 'proposed'
      ? proposalSummary?.proposed ?? []
      : proposalSummary?.nonProposed ?? [];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              Blind Shortlist
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Review &amp; Lock Shortlist
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Select candidates on evidence alone. Identities unlock only after locking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                isLocked
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
              }`}
            >
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {isLocked ? 'Shortlist Locked' : 'Draft Preview (Unlocked)'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1 text-[11px] font-semibold text-text-main">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-[#A8FFCB]" />
              Zero PII Exposed
            </span>
          </div>
        </div>

        {/* Campaign Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
            >
              {campaigns.map((c) => (
                <option key={c.campaign.id} value={c.campaign.id}>
                  {c.campaign.job_title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setAuditModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
            >
              <History className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Shortlist Audit ({auditLogs.length})</span>
            </button>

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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && (
              <>
                <button
                  type="button"
                  disabled={recalculating}
                  onClick={() => void handleRecalculateAndPreview()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                >
                  {recalculating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  )}
                  <span>Refresh Preview</span>
                </button>

                <MagneticButton
                  variant="primary"
                  disabled={locking || selectedIds.length === 0}
                  onClick={() => setLockModalOpen(true)}
                >
                  {locking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                  <span>Review &amp; Lock Shortlist ({selectedIds.length})</span>
                </MagneticButton>
              </>
            )}

            {isLocked && (
              <button
                type="button"
                onClick={() => setReopenModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Request Admin Correction</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Shortlist Rules Strip */}
        {config && (
          <div className="grid grid-cols-2 gap-3 border-t border-line-subtle/10 pt-4 sm:grid-cols-4 text-xs">
            <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3">
              <p className="text-[11px] text-text-muted">Max Shortlist Cap</p>
              <p className="mt-0.5 font-display text-lg font-bold text-text-main">
                {selectedIds.length} / {config.maximum_shortlist_size}
              </p>
            </div>
            <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3">
              <p className="text-[11px] text-text-muted">Min Qualifying Score</p>
              <p className="mt-0.5 font-display text-lg font-bold text-lime-700 dark:text-[#C8FF2E]">
                {config.minimum_qualifying_score}/100
              </p>
            </div>
            <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3">
              <p className="text-[11px] text-text-muted">Completion Policy</p>
              <p className="mt-0.5 text-sm font-bold text-text-main">
                {config.require_evaluation_completion ? 'Strict 100% Required' : 'Provisional Allowed'}
              </p>
            </div>
            <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset/70 p-3">
              <p className="text-[11px] text-text-muted">Config Version &amp; Tie #1</p>
              <p className="mt-0.5 truncate text-xs font-bold text-text-main">
                v{config.config_version} •{' '}
                {TIE_BREAKER_LABELS[config.tie_breaker_order[0] ?? 'assignment_score']}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Immutable Locked Snapshot Receipt */}
      {activeLockedSnapshot && (
        <div className="glass-panel rounded-3xl border border-emerald-500/40 bg-emerald-500/5 p-6 shadow-glass space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500 dark:text-[#A8FFCB]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-text-main">
                  Immutable Blind Shortlist Snapshot Locked
                </h3>
                <p className="mt-0.5 text-xs text-text-muted">
                  Snapshot {activeLockedSnapshot.id.slice(0, 8).toUpperCase()} • Config v
                  {activeLockedSnapshot.ranking_config_version} • {activeLockedSnapshot.shortlist_size}{' '}
                  shortlisted • Finalized {new Date(activeLockedSnapshot.finalized_at).toLocaleString()}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
              Applicants Notified
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-emerald-500/20 pt-3">
            <button
              type="button"
              onClick={() => navigate(`/company/campaigns/${selectedCampaignId}/shortlisted`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90"
            >
              <span>Open Shortlisted Identities &amp; Outreach</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {/* Proposal Summary Tabs */}
      {proposalSummary && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setViewMode('proposed')}
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                viewMode === 'proposed'
                  ? 'border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main'
                  : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
              }`}
            >
              Proposed Eligible Top N ({proposalSummary.proposed.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('excluded')}
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                viewMode === 'excluded'
                  ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-text-main'
                  : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
              }`}
            >
              Not Proposed / Incomplete / Below Threshold ({proposalSummary.nonProposed.length})
            </button>
          </div>

          {proposalSummary.tiedScoreGroups > 0 && (
            <span className="rounded-full border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1 text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
              {proposalSummary.tiedScoreGroups} tied score group(s) resolved deterministically
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <span>Loading shortlist preview and audit trail...</span>
        </div>
      ) : displayedList.length === 0 ? (
        <EmptyState
          icon={<Award className="h-7 w-7" />}
          badge={viewMode === 'proposed' ? '0 Proposed Candidates' : '0 Excluded Candidates'}
          title={
            rankings.length === 0
              ? 'Run Server Rankings First'
              : viewMode === 'proposed'
                ? 'No Candidates Meet Current Shortlist Criteria'
                : 'No Non-Proposed Candidates'
          }
          description={
            rankings.length === 0
              ? 'Click Refresh Preview to calculate rankings for this campaign.'
              : 'Check the other tab or adjust shortlist rules before locking.'
          }
          action={
            rankings.length === 0 ? (
              <MagneticButton variant="primary" onClick={() => void handleRecalculateAndPreview()}>
                <RefreshCw className="h-4 w-4" />
                <span>Generate Rankings &amp; Shortlist Preview</span>
              </MagneticButton>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {displayedList.map((assessment) => {
            const { candidate, category, eligibilityReason, tieNote } = assessment;
            const sb = candidate.score_breakdown;
            const isPicked = selectedIds.includes(candidate.application_id);
            const isCompared = compareIds.includes(candidate.application_id);

            return (
              <div
                key={candidate.application_id}
                className={`glass-panel rounded-3xl p-5 shadow-glass space-y-4 transition ${
                  isPicked ? 'border-emerald-500/45' : 'border-line-subtle/15'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 font-mono text-text-main">
                      <span className="text-[9px] uppercase text-text-muted">Rank</span>
                      <span className="text-sm font-bold">
                        {candidate.ranking_position ? `#${candidate.ranking_position}` : '—'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-text-main">
                          {candidate.anonymous_applicant_id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            CATEGORY_BADGE[category]
                          }`}
                        >
                          {category.replace('_', ' ')}
                        </span>
                        <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-[10px] text-text-muted">
                          {sb?.evaluation_completeness ?? 0}% complete
                        </span>
                        {isPicked && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                            <CheckCircle2 className="h-3 w-3" />
                            {isLocked ? 'Locked Shortlist' : 'Selected'}
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-medium text-text-main">{eligibilityReason}</p>
                      {tieNote && (
                        <p className="text-[11px] text-lime-700 dark:text-[#C8FF2E]">{tieNote}</p>
                      )}
                      {sb?.reviewer_feedback?.reviewer_notes && (
                        <p className="text-[11px] text-text-muted">
                          Reviewer Note: {sb.reviewer_feedback.reviewer_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-text-muted">Overall Score</p>
                    <p className="font-display text-2xl font-bold text-text-main">
                      {candidate.overall_score !== null ? `${candidate.overall_score}/100` : 'Pending'}
                    </p>
                  </div>
                </div>

                {/* Scores Strip */}
                <div className="grid grid-cols-2 gap-2 border-t border-line-subtle/10 pt-3 sm:grid-cols-5 text-xs">
                  <div className="rounded-xl bg-bg-inset/70 p-2.5">
                    <p className="text-[10px] text-text-muted">Assignment</p>
                    <p className="font-mono font-bold text-text-main">{sb?.assignment_score ?? 'Pending'}</p>
                  </div>
                  <div className="rounded-xl bg-bg-inset/70 p-2.5">
                    <p className="text-[10px] text-text-muted">Tech Skills</p>
                    <p className="font-mono font-bold text-text-main">{sb?.technical_skill_score ?? 'Pending'}</p>
                  </div>
                  <div className="rounded-xl bg-bg-inset/70 p-2.5">
                    <p className="text-[10px] text-text-muted">Problem Solving</p>
                    <p className="font-mono font-bold text-text-main">{sb?.problem_solving_score ?? 'Pending'}</p>
                  </div>
                  <div className="rounded-xl bg-bg-inset/70 p-2.5">
                    <p className="text-[10px] text-text-muted">Questions</p>
                    <p className="font-mono font-bold text-text-main">
                      {sb?.question_performance_score ?? 'Pending'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-bg-inset/70 p-2.5">
                    <p className="text-[10px] text-text-muted">Reviewer Status</p>
                    <p className="truncate font-mono font-bold text-text-main">
                      {sb?.reviewer_feedback?.final_review_status ?? candidate.evaluation_status}
                    </p>
                  </div>
                </div>

                {/* Candidate Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle/10 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        isLocked
                          ? 'cursor-not-allowed border-line-subtle/10 bg-bg-inset/40 text-text-muted'
                          : 'cursor-pointer border-line-subtle/20 bg-bg-inset text-text-main'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={isPicked}
                        onChange={() => toggleSelectCandidate(candidate.application_id)}
                        className="accent-emerald-500"
                      />
                      <span>{isPicked ? 'Included in Shortlist' : 'Include in Shortlist'}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => toggleCompare(candidate.application_id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        isCompared
                          ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-800 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/15 bg-bg-inset text-text-muted'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                      <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectItem(assessment)}
                      className="rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main"
                    >
                      Inspect Evidence
                    </button>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => void handleFlagReview(candidate)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>Flag Review</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Human Approval & Lock Modal */}
      {lockModalOpen && config && proposalSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-line-subtle/10 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-text-main">
                  Confirm &amp; Lock Blind Shortlist
                </h3>
                <p className="mt-0.5 text-xs text-text-muted">
                  Locks selected IDs (v{config.config_version}) and notifies applicants of their status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLockModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5 text-text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-text-muted">Shortlisted</p>
                <p className="mt-0.5 font-display text-xl font-bold text-emerald-600 dark:text-[#A8FFCB]">
                  {selectedIds.length} / {config.maximum_shortlist_size}
                </p>
              </div>
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3">
                <p className="text-text-muted">Non-Selected</p>
                <p className="mt-0.5 font-display text-xl font-bold text-text-main">
                  {Math.max(0, rankings.length - selectedIds.length)}
                </p>
              </div>
            </div>

            {(selectedUnresolvedWarnings.incomplete > 0 || selectedUnresolvedWarnings.flagged > 0) && (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Warning: Unresolved Items Selected
                </div>
                <p className="mt-1">
                  {selectedUnresolvedWarnings.incomplete} incomplete evaluation(s) and{' '}
                  {selectedUnresolvedWarnings.flagged} flagged candidate(s) are included in your selection.
                </p>
              </div>
            )}

            <textarea
              rows={3}
              value={confirmationNote}
              onChange={(e) => setConfirmationNote(e.target.value)}
              placeholder="Mandatory human approval rationale / reviewer summary..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main"
            />

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={humanApprovalChecked}
                onChange={(e) => setHumanApprovalChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
              />
              <span className="text-text-main">
                I confirm that authorized human reviewers inspected candidate evidence and approve locking this blind shortlist snapshot.
              </span>
            </label>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLockModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLockShortlist()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Confirm &amp; Lock Shortlist</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controlled Administrative Correction Modal */}
      {reopenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl border border-amber-500/40 p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-lg font-bold text-text-main">
              Administrative Shortlist Correction
            </h3>
            <p className="text-xs text-text-muted">
              Reopening a locked shortlist is permanently audit-logged with your reason.
            </p>
            <textarea
              rows={3}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Explain why a correction is required (min 10 characters)..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReopenModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reopening}
                onClick={() => void handleAdministrativeReopen()}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                {reopening ? 'Reopening...' : 'Log & Reopen Shortlist'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Modal */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[84vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <span className="font-mono font-bold text-lime-700 dark:text-[#C8FF2E]">
                {inspectItem.candidate.anonymous_applicant_id} • Eligibility &amp; Evidence
              </span>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="rounded-lg border border-line-subtle/15 bg-bg-inset p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="font-semibold text-text-main">{inspectItem.eligibilityReason}</p>
            <p className="text-text-muted">{inspectItem.candidate.explanation}</p>
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
              <p className="font-semibold text-text-main">Submission Evidence</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-text-muted">
                {(inspectItem.candidate.score_breakdown?.evidence_highlights ?? []).map((ev) => (
                  <li key={ev}>{ev}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {compareModalOpen && compareCandidates.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[86vh] w-full max-w-4xl overflow-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <h3 className="font-display text-lg font-bold text-text-main">
                Blind Shortlist Candidate Comparison
              </h3>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="glass-table-shell overflow-x-auto rounded-2xl">
              <table className="glass-table w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line-subtle/15 text-text-muted">
                    <th className="py-3 px-4">Factor (No PII)</th>
                    {compareCandidates.map((c) => (
                      <th key={c.application_id} className="py-3 px-4 font-mono font-bold text-text-main">
                        {c.anonymous_applicant_id} (#{c.ranking_position ?? '—'})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle/10">
                  <tr>
                    <td className="py-2.5 px-4 text-text-muted">Overall Score</td>
                    {compareCandidates.map((c) => (
                      <td key={`ov-${c.application_id}`} className="py-2.5 px-4 font-bold text-text-main">
                        {c.overall_score ?? 'Pending'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-text-muted">Assignment Score</td>
                    {compareCandidates.map((c) => (
                      <td key={`as-${c.application_id}`} className="py-2.5 px-4 text-text-main">
                        {c.score_breakdown?.assignment_score ?? 'Pending'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-text-muted">Technical Skills</td>
                    {compareCandidates.map((c) => (
                      <td key={`ts-${c.application_id}`} className="py-2.5 px-4 text-text-main">
                        {c.score_breakdown?.technical_skill_score ?? 'Pending'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-text-muted">Questions Score</td>
                    {compareCandidates.map((c) => (
                      <td key={`qs-${c.application_id}`} className="py-2.5 px-4 text-text-main">
                        {c.score_breakdown?.question_performance_score ?? 'Pending'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-text-muted">Matched Skills</td>
                    {compareCandidates.map((c) => (
                      <td key={`ms-${c.application_id}`} className="py-2.5 px-4 text-text-main">
                        {c.score_breakdown?.skill_match_details?.matched?.join(', ') || 'None'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Shortlist Audit Trail Modal */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[82vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line-subtle/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <h3 className="font-display text-lg font-bold text-text-main">
                Shortlist Audit Trail ({auditLogs.length})
              </h3>
              <button
                type="button"
                onClick={() => setAuditModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-text-muted">No shortlist actions logged yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">{log.action}</span>
                      <span className="text-[10px] text-text-muted">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    {log.reason && <p className="mt-1 text-text-main">{log.reason}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
