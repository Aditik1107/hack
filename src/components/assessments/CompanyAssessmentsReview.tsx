import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  FileCheck2,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Unlock,
  Wrench,
} from 'lucide-react';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  fetchCompanyAssessmentReports,
  fetchCompanyOAUnlockQueue,
  unlockCandidateOA,
} from '@/services/assessmentService';
import type {
  AssessmentStage,
  CompanyAssessmentReportItem,
  CompanyOAUnlockQueueItem,
  ExtractedQuizIntelligence,
} from '@/types/assessment';

const STAGE_LABEL: Record<AssessmentStage, string> = {
  post_assignment_quiz: 'Stage 2: Post-Assignment Quiz',
  coding_oa: 'Stage 3: Secure Coding / OA',
  post_oa_quiz: 'Stage 4: Post-OA Quiz',
};

const RICH_TYPE_LABELS: Record<string, string> = {
  mcq: 'Scenario Decision',
  multi_select: 'Multi-Select Audit',
  code_trace: 'Code Output Trace',
  bug_spotter: 'Interactive Bug Spotter',
  ordering: 'Pipeline Ordering',
  tradeoff_matrix: 'Engineering Diagnostic Matrix',
};

export function CompanyAssessmentsReview() {
  const { pushToast } = useToast();
  const [reports, setReports] = useState<CompanyAssessmentReportItem[]>([]);
  const [oaQueue, setOaQueue] = useState<CompanyOAUnlockQueueItem[]>([]);
  const [unlockingAppId, setUnlockingAppId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [stageFilter, setStageFilter] = useState<'all' | AssessmentStage>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError(null);
    const [repRes, queueRes] = await Promise.all([
      fetchCompanyAssessmentReports(),
      fetchCompanyOAUnlockQueue(),
    ]);
    setLoading(false);
    if (!repRes.ok || !repRes.data) {
      setError(repRes.message);
      return;
    }
    setReports(repRes.data);
    if (queueRes.ok && queueRes.data) {
      setOaQueue(queueRes.data);
    }
    if (!selectedId && repRes.data.length > 0) {
      setSelectedId(repRes.data[0].session_id);
    }
  };

  useEffect(() => {
    void loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUnlockOA = async (item: CompanyOAUnlockQueueItem) => {
    setUnlockingAppId(item.application_id);
    const res = await unlockCandidateOA(item.application_id);
    setUnlockingAppId(null);
    if (!res.ok || !res.data) {
      pushToast({ title: 'Unlock failed', description: res.message, variant: 'warning' });
      return;
    }
    setOaQueue((prev) =>
      prev.map((q) =>
        q.application_id === item.application_id
          ? { ...q, oa_unlocked: true, oa_unlocked_at: res.data!.oa_unlocked_at }
          : q
      )
    );
    pushToast({
      title: `Coding / OA Unlocked for ${item.anonymous_applicant_id}`,
      description: 'Candidate has been notified and can now launch Stage 3.',
      variant: 'success',
    });
  };

  const campaignsList = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of reports) map.set(r.campaign_id, r.job_title);
    for (const q of oaQueue) map.set(q.campaign_id, q.job_title);
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [reports, oaQueue]);

  const filteredQueue = useMemo(() => {
    return oaQueue.filter((q) => campaignFilter === 'all' || q.campaign_id === campaignFilter);
  }, [oaQueue, campaignFilter]);

  const pendingUnlockCount = useMemo(
    () => filteredQueue.filter((q) => !q.oa_unlocked && q.assignment_submitted).length,
    [filteredQueue]
  );

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (campaignFilter !== 'all' && r.campaign_id !== campaignFilter) return false;
      if (stageFilter !== 'all' && r.stage !== stageFilter) return false;
      return true;
    });
  }, [reports, campaignFilter, stageFilter]);

  const selected = useMemo(
    () => filtered.find((r) => r.session_id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              ExamSecure Blind Proctoring &amp; OA Review
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Coding / OA &amp; Verification Quiz Reports
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Inspect anonymous candidate scores, submitted code, post-assignment/post-OA quiz answers, and tamper-evident SHA-256 proctoring logs — zero candidate PII or webcam photos exposed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadReports()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
          >
            <option value="all">All Campaigns ({reports.length})</option>
            {campaignsList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | AssessmentStage)}
            className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
          >
            <option value="all">All Assessment Stages</option>
            <option value="post_assignment_quiz">Stage 2: Post-Assignment Quiz</option>
            <option value="coding_oa">Stage 3: Coding / OA Test</option>
            <option value="post_oa_quiz">Stage 4: Post-OA Quiz</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-600 dark:text-amber-300">
          {error}
        </div>
      )}

      {/* Controlled Blind OA Release Queue */}
      {!loading && filteredQueue.length > 0 && (
        <div className="glass-panel rounded-3xl border border-lime-600/25 p-5 shadow-glass space-y-4 dark:border-[#C8FF2E]/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                <Unlock className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-text-main">
                  Stage 3 Coding / OA Release Queue
                </h3>
                <p className="text-[11px] text-text-muted">
                  Coding / OA stays locked after Stage 2 until you explicitly unlock each anonymous candidate.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
                {pendingUnlockCount} Awaiting Unlock
              </span>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                {filteredQueue.filter((q) => q.oa_unlocked).length} Unlocked
              </span>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {filteredQueue.map((item) => {
              const s2Done =
                item.post_assignment_quiz_status === 'submitted' ||
                item.post_assignment_quiz_status === 'auto_submitted_timeout' ||
                item.post_assignment_quiz_status === 'flagged_auto_submitted';
              const unlocking = unlockingAppId === item.application_id;

              return (
                <div
                  key={item.application_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-text-main">
                        {item.anonymous_applicant_id}
                      </span>
                      <span className="text-[11px] text-text-muted">{item.job_title}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          item.assignment_submitted
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-bg-card text-text-muted'
                        }`}
                      >
                        S1: {item.assignment_submitted ? 'Submitted' : 'Pending'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          s2Done
                            ? 'bg-lime-500/15 text-lime-800 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                            : 'bg-bg-card text-text-muted'
                        }`}
                      >
                        S2 Quiz: {s2Done ? `${item.post_assignment_quiz_score ?? 0}%` : 'Pending'}
                      </span>
                      {item.coding_oa_status && (
                        <span className="rounded-full bg-bg-card px-2 py-0.5 text-text-main">
                          S3 OA:{' '}
                          {item.coding_oa_score !== null
                            ? `${item.coding_oa_score}%`
                            : item.coding_oa_status}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.oa_unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      OA Unlocked
                    </span>
                  ) : !item.assignment_submitted ? (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-1.5 text-[11px] text-text-muted">
                      <Lock className="h-3 w-3" />
                      Awaiting S1
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={unlocking}
                      onClick={() => void handleUnlockOA(item)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        s2Done
                          ? 'bg-black text-white hover:opacity-90 dark:bg-[#C8FF2E] dark:text-black'
                          : 'border border-line-subtle/25 bg-bg-card text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50'
                      }`}
                    >
                      {unlocking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : s2Done ? (
                        <Unlock className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {s2Done ? 'Unlock OA Test' : 'Pre-Unlock OA'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading Coding / OA &amp; proctoring telemetry...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Code2 className="h-7 w-7" />}
          badge="0 Assessment Sessions"
          title="No Quiz or Coding OA Submissions Yet"
          description="Once applicants complete Stage 2 (Post-Assignment Quiz), Stage 3 (Secure Coding/OA), or Stage 4 (Post-OA Quiz), their blind scores and ExamSecure proctoring reports appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Session Selector */}
          <div className="space-y-2 lg:col-span-4">
            <div className="glass-panel max-h-[600px] space-y-2 overflow-y-auto rounded-3xl p-3">
              {filtered.map((item) => {
                const active = selected?.session_id === item.session_id;
                return (
                  <button
                    key={item.session_id}
                    type="button"
                    onClick={() => setSelectedId(item.session_id)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-lime-600/60 bg-lime-500/10 dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/10'
                        : 'border-line-subtle/10 bg-bg-inset/60 hover:border-line-subtle/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-text-main">
                        {item.anonymous_applicant_id}
                      </span>
                      <span className="rounded-lg bg-bg-card px-2 py-0.5 font-mono text-[11px] font-bold text-text-main">
                        {item.auto_score !== null ? `${item.auto_score}%` : item.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-text-main">
                      {STAGE_LABEL[item.stage]}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-text-muted">
                      {item.job_title} • Trust {Math.round(item.proctor_trust_score)}% • Strikes:{' '}
                      {item.violation_count}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detailed Report */}
          {selected && (
            <div className="space-y-5 lg:col-span-8">
              <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-lime-600/40 bg-lime-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-text-main dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                        {selected.anonymous_applicant_id}
                      </span>
                      <span className="text-xs font-semibold text-text-main">
                        {STAGE_LABEL[selected.stage]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-[10px] text-text-muted">
                        {selected.oa_source === 'meritiq_generated' ? (
                          <>
                            <Sparkles className="h-3 w-3" /> MeritIQ OA
                          </>
                        ) : (
                          <>
                            <Wrench className="h-3 w-3" /> Company OA
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      {selected.job_title} • Status: {selected.status}
                    </p>
                  </div>

                  <div className="flex gap-2 font-mono text-xs">
                    <span className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 font-bold text-text-main">
                      Score: {selected.auto_score ?? 0}%
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold ${
                        selected.proctor_trust_score >= 80
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                      }`}
                    >
                      {selected.proctor_trust_score >= 80 ? (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      )}
                      Trust: {Math.round(selected.proctor_trust_score)}%
                    </span>
                  </div>
                </div>

                {/* Proctoring Summary Counters */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                  <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3">
                    <p className="text-text-muted">Tab Switches</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-text-main">
                      {selected.proctor_summary?.tab_switches ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3">
                    <p className="text-text-muted">Fullscreen Exits</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-text-main">
                      {selected.proctor_summary?.fullscreen_exits ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3">
                    <p className="text-text-muted">Copy / DevTools</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-text-main">
                      {(selected.proctor_summary?.copy_paste_blocks ?? 0) +
                        (selected.proctor_summary?.devtools_attempts ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3">
                    <p className="text-text-muted">Webcam Anomalies</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-text-main">
                      {selected.proctor_summary?.webcam_anomalies ?? 0}
                    </p>
                  </div>
                </div>

                {/* Extracted Candidate Intelligence Profile (from 6-Type Verification Quiz) */}
                {(() => {
                  const intel = selected.grading_breakdown?.extracted_intelligence as
                    | ExtractedQuizIntelligence
                    | undefined;
                  const dims = intel?.dimensions ? Object.entries(intel.dimensions) : [];
                  if (dims.length === 0) return null;

                  return (
                    <div className="space-y-4 border-t border-line-subtle/10 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                          <Brain className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                          Extracted Candidate Intelligence Profile
                        </h3>
                        <span className="rounded-full border border-lime-600/35 bg-lime-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-lime-800 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
                          Signal Score: {intel?.overall_signal_score ?? selected.auto_score ?? 0}%
                        </span>
                      </div>

                      {/* Dimension Bars */}
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {dims.map(([dimKey, stats]) => (
                          <div
                            key={dimKey}
                            className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold capitalize text-text-main">
                                {dimKey}
                              </span>
                              <span className="font-mono font-bold text-text-main">
                                {stats.pct}%
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-card">
                              <div
                                className={`h-full rounded-full ${
                                  stats.pct >= 75
                                    ? 'bg-emerald-500 dark:bg-[#C8FF2E]'
                                    : stats.pct >= 50
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, stats.pct))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Strengths & Interview Probe Areas */}
                      {((intel?.strengths?.length ?? 0) > 0 ||
                        (intel?.probe_areas?.length ?? 0) > 0) && (
                        <div className="grid gap-3 sm:grid-cols-2 text-xs">
                          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
                            <p className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verified Strengths
                            </p>
                            {intel?.strengths?.length ? (
                              <div className="flex flex-wrap gap-1.5">
                                {intel.strengths.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-lg border border-emerald-500/30 bg-bg-card px-2 py-0.5 text-[11px] text-text-main"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-text-muted">No strong dimensions yet.</p>
                            )}
                          </div>

                          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-2">
                            <p className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300">
                              <Target className="h-3.5 w-3.5" />
                              Suggested Interview Probes
                            </p>
                            {intel?.probe_areas?.length ? (
                              <div className="flex flex-wrap gap-1.5">
                                {intel.probe_areas.map((p) => (
                                  <span
                                    key={p}
                                    className="rounded-lg border border-amber-500/30 bg-bg-card px-2 py-0.5 text-[11px] text-text-main"
                                  >
                                    {p}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-text-muted">
                                Balanced across all verified dimensions.
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Extracted Claims */}
                      {(intel?.extracted_claims?.length ?? 0) > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-text-main">
                            Extracted Engineering Claims ({intel!.extracted_claims.length})
                          </p>
                          <div className="space-y-2">
                            {intel!.extracted_claims.map((claim, cIdx) => (
                              <div
                                key={`${claim.topic}-${cIdx}`}
                                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-text-main">
                                    {claim.topic}
                                  </span>
                                  <span className="rounded bg-bg-card px-1.5 py-0.5 font-mono text-[10px] uppercase text-text-muted">
                                    {RICH_TYPE_LABELS[claim.type] ?? claim.type}
                                  </span>
                                </div>
                                <p className="mt-1 text-text-muted">{claim.summary}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Multi-Format Verification Quiz Responses */}
                {selected.candidate_answers?.rich &&
                  Object.keys(selected.candidate_answers.rich).length > 0 && (
                    <div className="space-y-3 border-t border-line-subtle/10 pt-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                        <Sparkles className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                        Multi-Format Verification Responses
                      </h3>
                      {(selected.questions_snapshot?.rich_questions ?? []).map((rq) => {
                        const ans = selected.candidate_answers?.rich?.[rq.id];
                        if (!ans) return null;
                        return (
                          <div
                            key={rq.id}
                            className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5 text-xs space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-text-main">{rq.topic}</span>
                              <span className="rounded-full border border-line-subtle/15 bg-bg-card px-2 py-0.5 font-mono text-[10px] uppercase text-text-muted">
                                {RICH_TYPE_LABELS[rq.type] ?? rq.type} • {rq.signal_dimension}
                              </span>
                            </div>

                            {rq.type === 'mcq' && typeof ans.selected_index === 'number' && (
                              <p className="text-text-muted">
                                Selected:{' '}
                                <strong className="text-text-main">
                                  {rq.options?.[ans.selected_index] ?? `Option #${ans.selected_index}`}
                                </strong>
                              </p>
                            )}

                            {rq.type === 'multi_select' && (
                              <div className="space-y-1 text-text-muted">
                                <p className="font-medium text-text-main">Selected Safeguards:</p>
                                <ul className="list-disc pl-4 space-y-0.5">
                                  {(ans.selected_indices ?? []).map((i) => (
                                    <li key={i}>{rq.options?.[i] ?? `Option #${i}`}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {rq.type === 'code_trace' && (
                              <p className="font-mono text-text-muted">
                                Traced stdout:{' '}
                                <strong className="text-text-main">
                                  {ans.trace_output || '(empty)'}
                                </strong>
                              </p>
                            )}

                            {rq.type === 'bug_spotter' && (
                              <div className="space-y-1 text-text-muted">
                                <p>
                                  Flagged Line:{' '}
                                  <strong className="font-mono text-text-main">
                                    Line {ans.selected_line ?? '—'}
                                  </strong>
                                </p>
                                <p>
                                  Proposed Fix:{' '}
                                  <span className="text-text-main">
                                    {ans.fix_explanation || '(none provided)'}
                                  </span>
                                </p>
                              </div>
                            )}

                            {rq.type === 'ordering' && (
                              <ol className="list-decimal pl-4 space-y-0.5 text-text-muted">
                                {(ans.ordered_steps ?? []).map((step, i) => (
                                  <li key={`${step}-${i}`}>{step}</li>
                                ))}
                              </ol>
                            )}

                            {rq.type === 'tradeoff_matrix' && (
                              <div className="space-y-1.5">
                                {(rq.matrix_fields ?? []).map((f) => (
                                  <div
                                    key={f.key}
                                    className="rounded-xl border border-line-subtle/10 bg-bg-card p-2.5"
                                  >
                                    <p className="text-[11px] font-semibold text-text-main">
                                      {f.label}
                                    </p>
                                    <p className="mt-0.5 whitespace-pre-line text-text-muted">
                                      {ans.matrix_values?.[f.key] || '(empty)'}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* Submitted Code Review */}
                {selected.candidate_answers?.code &&
                  Object.keys(selected.candidate_answers.code).length > 0 && (
                    <div className="space-y-3 border-t border-line-subtle/10 pt-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                        <Code2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                        Submitted Coding Solutions
                      </h3>
                      {Object.entries(selected.candidate_answers.code).map(([probId, entry]) => (
                        <div
                          key={probId}
                          className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-text-main">{probId}</span>
                            <span className="font-mono text-[11px] text-text-muted">
                              {entry.language}
                              {entry.visible_total !== undefined
                                ? ` • ${entry.visible_passed ?? 0}/${entry.visible_total} visible tests`
                                : ''}
                            </span>
                          </div>
                          <pre className="max-h-60 overflow-auto rounded-xl bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100">
                            {entry.source || '// Empty submission'}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}

                {/* Open-Ended Verification Quiz Answers */}
                {selected.candidate_answers?.open &&
                  Object.keys(selected.candidate_answers.open).length > 0 && (
                    <div className="space-y-3 border-t border-line-subtle/10 pt-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                        <FileCheck2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                        Candidate Verification Quiz Explanations
                      </h3>
                      {Object.entries(selected.candidate_answers.open).map(([qId, text]) => {
                        const qObj = selected.questions_snapshot?.open_questions?.find(
                          (q) => q.id === qId
                        );
                        return (
                          <div
                            key={qId}
                            className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5 text-xs space-y-1.5"
                          >
                            <p className="font-semibold text-text-main">
                              {qObj?.question_text ?? qId}
                            </p>
                            <p className="whitespace-pre-line text-text-muted">
                              {text || '(No answer submitted)'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* Tamper-Evident SHA-256 Proctoring Event Timeline */}
                <div className="space-y-2 border-t border-line-subtle/10 pt-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
                    <ShieldCheck className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                    Tamper-Evident Proctoring Audit Trail ({selected.proctor_events.length})
                  </h3>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                    {selected.proctor_events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle/10 bg-bg-inset px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          {ev.severity === 'info' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                          )}
                          <span className="font-mono font-semibold text-text-main">
                            {ev.event_type}
                          </span>
                          <span className="rounded bg-bg-card px-1.5 py-0.5 font-mono text-[10px] uppercase text-text-muted">
                            {ev.severity}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-text-muted">
                          #{ev.event_hash} • {new Date(ev.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
