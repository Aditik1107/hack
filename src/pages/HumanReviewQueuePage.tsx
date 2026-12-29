import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Code2,
  EyeOff,
  FileWarning,
  PauseCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import { useToast } from '@/components/ui/ToastProvider';
import { JUDGE_DEMO_CANDIDATES, JUDGE_DEMO_ROLE } from '@/data/judgeDemoData';
import {
  fetchHumanReviewDecisions,
  submitHumanReviewDecision,
  type HumanReviewDecisionRecord,
  type HumanReviewVerdict,
} from '@/services/humanReviewService';
import { cn } from '@/utils/cn';

const FLAGGED_QUEUE = JUDGE_DEMO_CANDIDATES.filter((c) => c.flaggedForHumanReview);

export default function HumanReviewQueuePage() {
  const { pushToast } = useToast();
  const [selectedId, setSelectedId] = useState(FLAGGED_QUEUE[0]?.blindId ?? '9D40');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [decisions, setDecisions] = useState<HumanReviewDecisionRecord[]>([]);

  const activeCandidate =
    FLAGGED_QUEUE.find((c) => c.blindId === selectedId) ?? FLAGGED_QUEUE[0];

  useEffect(() => {
    void fetchHumanReviewDecisions().then(setDecisions);
  }, []);

  const handleAdjudicate = async (verdict: HumanReviewVerdict) => {
    if (!activeCandidate) return;
    if (reason.trim().length < 10) {
      pushToast({
        title: 'Mandatory Reason Required',
        description: 'Enter at least 10 characters explaining your adjudication decision.',
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    const res = await submitHumanReviewDecision({
      anonymousApplicantId: activeCandidate.blindId,
      decision: verdict,
      reason,
      contradictionSummary:
        activeCandidate.contradictions?.map((c) => c.codeEvidence).join(' | ') ??
        'Quiz vs submitted code contradiction.',
    });
    setSubmitting(false);

    if (!res.ok || !res.record) {
      pushToast({ title: 'Could not log decision', description: res.message, variant: 'warning' });
      return;
    }

    setDecisions((prev) => [res.record!, ...prev]);
    setReason('');
    pushToast({
      title: `Candidate ${activeCandidate.blindId}: ${verdict.toUpperCase()}`,
      description: res.message,
      variant: 'success',
    });
  };

  if (!activeCandidate) return null;

  const lines = activeCandidate.code.split('\n');
  const latestForCandidate = decisions.find(
    (d) => d.anonymous_applicant_id === activeCandidate.blindId
  );

  return (
    <div className="min-h-screen px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Breadcrumb & Blind Notice */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/demo"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-text-muted hover:text-text-main"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Judge Demo (/demo)</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/35 bg-lime-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-lime-700 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
            <EyeOff className="h-3.5 w-3.5" />
            <span>Blind Reviewer Queue • Zero PII Exposed</span>
          </span>
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-300">
              <FileWarning className="h-3.5 w-3.5" />
              <span>Human-in-the-Loop Contradiction Adjudication</span>
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-text-main">
              Human Review Queue
            </h1>
            <p className="mt-1 text-xs text-text-muted sm:text-sm">
              Submissions flagged when quiz answers contradict submitted code are held for mandatory human reasoning — never auto-rejected by AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FLAGGED_QUEUE.map((item) => (
              <button
                key={item.blindId}
                type="button"
                onClick={() => setSelectedId(item.blindId)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-xs font-bold transition',
                  selectedId === item.blindId
                    ? 'border-amber-500/65 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-line-subtle/20 bg-bg-card text-text-muted hover:text-text-main'
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{item.blindId} • HOLD</span>
              </button>
            ))}
          </div>
        </div>

        {/* Active Candidate Banner */}
        <div className="glass-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-lg font-bold text-text-main">
                Blind ID: {activeCandidate.blindId}
              </span>
              <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                {latestForCandidate
                  ? `Adjudicated: ${latestForCandidate.decision.toUpperCase()}`
                  : 'Review Pending (HOLD)'}
              </span>
              <RP4ReceiptPill
                hash={latestForCandidate?.rp4_hash || activeCandidate.rp4Hash}
                anonymousId={activeCandidate.blindId}
                timestamp={latestForCandidate?.created_at || activeCandidate.rp4Timestamp}
                eventType={latestForCandidate ? 'human_review_adjudicated' : activeCandidate.rp4Event}
              />
            </div>
            <p className="text-xs text-text-muted">
              Role: {JUDGE_DEMO_ROLE.title} • Code Rubric: 88/100 • Authorship Quiz: 4/15 (Contradiction)
            </p>
          </div>
        </div>

        {/* Side-by-Side Comparison: Code Snippet vs. Contradictory Quiz Answers */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Submitted Code Snippet */}
          <div className="glass-surface flex flex-col overflow-hidden rounded-2xl lg:col-span-6">
            <div className="flex items-center justify-between border-b border-line-subtle/15 bg-zinc-950 px-4 py-3 font-mono text-xs text-zinc-300">
              <span className="inline-flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#C8FF2E]" />
                <span>Submitted Code • {activeCandidate.fileName}</span>
              </span>
              <span className="text-[10px] text-amber-300">Lines 8–19 Contradicted</span>
            </div>
            <div className="flex-1 overflow-auto bg-[#0B0D11] p-3 font-mono text-xs leading-6 text-zinc-300">
              {lines.map((txt, idx) => {
                const lineNo = idx + 1;
                const cited = lineNo >= 8 && lineNo <= 19;
                return (
                  <div
                    key={lineNo}
                    className={cn(
                      'flex gap-3 rounded px-2 py-0.5',
                      cited
                        ? 'border-l-2 border-amber-400 bg-amber-500/12 text-white'
                        : 'border-l-2 border-transparent text-zinc-400'
                    )}
                  >
                    <span
                      className={cn(
                        'w-6 shrink-0 select-none text-right text-[11px]',
                        cited ? 'font-bold text-amber-300' : 'text-zinc-600'
                      )}
                    >
                      {lineNo}
                    </span>
                    <pre className="whitespace-pre-wrap break-all font-mono">{txt || ' '}</pre>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Contradictory Quiz Answers + Adjudication Controls */}
          <div className="flex flex-col justify-between gap-5 lg:col-span-6">
            <div className="space-y-4">
              {(activeCandidate.contradictions ?? []).map((item, idx) => (
                <div
                  key={idx}
                  className="glass-surface rounded-2xl border !border-amber-500/35 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                      Contradiction #{idx + 1} • {item.citedLines}
                    </span>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-300">
                      {item.severity} severity
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-text-main">{item.question}</p>
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3 text-xs">
                    <p className="font-mono text-[10px] uppercase text-rose-500">
                      Candidate Quiz Answer
                    </p>
                    <p className="mt-1 text-text-soft">&ldquo;{item.candidateAnswer}&rdquo;</p>
                  </div>
                  <div className="rounded-xl border border-lime-600/25 bg-lime-500/[0.06] p-3 text-xs dark:border-[#C8FF2E]/25 dark:bg-[#C8FF2E]/[0.06]">
                    <p className="font-mono text-[10px] uppercase text-lime-700 dark:text-[#C8FF2E]">
                      Actual Code Evidence ({item.citedLines})
                    </p>
                    <p className="mt-1 text-text-soft">{item.codeEvidence}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Mandatory Reason + Approve / Hold / Reject Actions */}
            <div className="glass-surface rounded-2xl p-5 space-y-4">
              <div>
                <label
                  htmlFor="reviewer-reason"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-text-main"
                >
                  Mandatory Adjudication Reason (Logged to Supabase &amp; Rings RP-4)
                </label>
                <textarea
                  id="reviewer-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Candidate could not explain O(n) hash-set or NFC normalization on lines 8–19; hold for live 10-min technical verification."
                  className="mt-2 w-full rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main placeholder:text-text-muted focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleAdjudicate('approve')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-lime-600/50 bg-lime-500/15 px-3 py-2.5 text-xs font-bold text-lime-700 transition hover:bg-lime-500/25 disabled:opacity-50 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleAdjudicate('hold')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-700 transition hover:bg-amber-500/25 disabled:opacity-50 dark:text-amber-300"
                >
                  <PauseCircle className="h-4 w-4" />
                  <span>Hold</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleAdjudicate('reject')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/25 disabled:opacity-50 dark:text-rose-400"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Decision Audit Trail */}
        <div className="glass-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-text-main">
              Human Review Audit Log ({decisions.length})
            </h2>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              Immutable Reason + RP-4 Hash Chain
            </span>
          </div>

          {decisions.length === 0 ? (
            <p className="text-xs text-text-muted">
              No decisions logged yet. Submit Approve, Hold, or Reject above with a reason to append an audited entry.
            </p>
          ) : (
            <div className="glass-table-shell overflow-x-auto rounded-xl">
              <table className="glass-table w-full min-w-[580px] text-left text-xs">
                <thead className="border-b border-line-subtle/15 font-mono text-[10px] uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Blind ID</th>
                    <th className="px-4 py-2.5">Verdict</th>
                    <th className="px-4 py-2.5">Mandatory Reason</th>
                    <th className="px-4 py-2.5">RP-4 Receipt</th>
                    <th className="px-4 py-2.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle/10">
                  {decisions.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono font-bold text-text-main">
                        {d.anonymous_applicant_id}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold uppercase text-lime-700 dark:text-[#C8FF2E]">
                        {d.decision}
                      </td>
                      <td className="px-4 py-3 text-text-soft">{d.reason}</td>
                      <td className="px-4 py-3">
                        {d.rp4_hash && (
                          <RP4ReceiptPill
                            hash={d.rp4_hash}
                            anonymousId={d.anonymous_applicant_id}
                            timestamp={d.created_at}
                            eventType="human_review_adjudicated"
                            compact
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[10px] text-text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(d.created_at).toLocaleTimeString()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
