import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  EyeOff,
  Scale,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FairnessBiasAuditTab } from '@/components/analytics/FairnessBiasAuditTab';
import {
  CodeEvidenceDrawer,
  type CodeEvidencePayload,
} from '@/components/evaluations/CodeEvidenceDrawer';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import {
  JUDGE_DEMO_CANDIDATES,
  JUDGE_DEMO_ROLE,
  type JudgeDemoCandidate,
} from '@/data/judgeDemoData';
import { cn } from '@/utils/cn';

type CompareView = 'side_by_side' | 'resume_baseline' | 'meritiq_blind';

export default function JudgeDemoPage() {
  const [view, setView] = useState<CompareView>('side_by_side');
  const [showBiasAudit, setShowBiasAudit] = useState(false);
  const [drawerEvidence, setDrawerEvidence] = useState<CodeEvidencePayload | null>(null);

  const openEvidence = (cand: JudgeDemoCandidate) => {
    setDrawerEvidence({
      blindId: cand.blindId,
      roleTitle: JUDGE_DEMO_ROLE.title,
      fileName: cand.fileName,
      language: cand.language,
      code: cand.code,
      overallScore: cand.meritScore,
      citations: cand.citations,
      rp4Hash: cand.rp4Hash,
      rp4Timestamp: cand.rp4Timestamp,
      rp4Event: cand.rp4Event,
    });
  };

  return (
    <div className="min-h-screen px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Mandatory Simulation Disclaimer Banner */}
        <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border !border-amber-500/40 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {JUDGE_DEMO_ROLE.disclaimer}
            </span>
          </div>
          <span className="font-mono text-[11px] text-text-muted">
            Zero-Login Judge Tour • Incursion 2027 FH-4
          </span>
        </div>

        {/* Hero Header */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-700 dark:bg-[#C8FF2E]" />
              <span>Blind Comparison Sandbox • Synthetic Cohort</span>
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
              {JUDGE_DEMO_ROLE.title}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-text-muted sm:text-sm">
              {JUDGE_DEMO_ROLE.blindNotice}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/reviewer"
              className="glass-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition hover:border-lime-600/60 dark:hover:border-[#C8FF2E]/60"
            >
              <UserCheck className="h-3.5 w-3.5 text-amber-500" />
              <span>Open Human Review Queue (9D40)</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowBiasAudit((prev) => !prev)}
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{showBiasAudit ? 'Hide Fairness Audit' : '0.98 Bias Audit & RP-4'}</span>
            </button>
          </div>
        </div>

        {/* View Toggle Pill: Side-by-Side | Résumé Baseline | MeritIQ Blind */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Shortlist comparison view"
            className="glass-surface inline-flex flex-wrap rounded-xl p-1"
          >
            {(
              [
                { id: 'side_by_side', label: 'Side-by-Side Comparison' },
                { id: 'resume_baseline', label: 'Résumé Baseline Only' },
                { id: 'meritiq_blind', label: 'MeritIQ Blind List Only' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={view === tab.id}
                onClick={() => setView(tab.id)}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-xs font-semibold transition',
                  view === tab.id
                    ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                    : 'text-text-muted hover:text-text-main'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-text-muted">
            {JUDGE_DEMO_ROLE.rubricWeights.map((w) => (
              <span
                key={w.name}
                className="rounded-full border border-line-subtle/15 bg-bg-card/75 px-2.5 py-0.5"
              >
                {w.name} {w.weight}
              </span>
            ))}
          </div>
        </div>

        {/* Comparison Cards / Glassified Table */}
        <div className="glass-table-shell overflow-x-auto rounded-2xl">
          <table className="glass-table w-full min-w-[740px] text-left text-xs sm:text-sm">
            <thead className="border-b border-line-subtle/15 font-mono text-[11px] uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-4 py-3.5">Blind ID</th>
                {view !== 'meritiq_blind' && (
                  <th className="px-4 py-3.5">
                    Résumé Baseline{' '}
                    <span className="font-normal normal-case opacity-75">
                      (Comparison Tier Only)
                    </span>
                  </th>
                )}
                {view !== 'resume_baseline' && (
                  <th className="px-4 py-3.5">MeritIQ Blind Outcome (No College/Name)</th>
                )}
                <th className="px-4 py-3.5">Proof &amp; Line Citations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle/10">
              {JUDGE_DEMO_CANDIDATES.map((cand) => (
                <tr key={cand.blindId} className="align-top">
                  {/* Blind ID */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle/20 bg-bg-card px-2.5 py-1 font-mono text-sm font-bold text-text-main">
                        <EyeOff className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        {cand.blindId}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-[10px] text-text-muted">
                      {view === 'meritiq_blind'
                        ? 'College Tier: Sealed (Blind Shield)'
                        : `Demo Comparison Tier: ${cand.comparisonOnlyCollegeTier}`}
                    </p>
                  </td>

                  {/* Résumé Baseline Column */}
                  {view !== 'meritiq_blind' && (
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold',
                            cand.resumeBaselineStatus === 'Selected'
                              ? 'border-zinc-400/40 bg-zinc-500/15 text-text-main'
                              : 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {cand.resumeBaselineStatus === 'Selected' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {cand.resumeBaselineStatus}
                        </span>
                        <span className="rounded-full border border-line-subtle/20 bg-bg-inset px-2 py-0.5 font-mono text-[10px] text-text-muted">
                          {cand.comparisonOnlyCollegeTier}
                        </span>
                      </div>
                      <p className="mt-2 max-w-xs text-xs leading-relaxed text-text-muted">
                        {cand.resumeBaselineReason}
                      </p>
                    </td>
                  )}

                  {/* MeritIQ Blind List Column */}
                  {view !== 'resume_baseline' && (
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-xs font-bold',
                            cand.meritStatus === 'IN'
                              ? 'border-lime-600/55 bg-lime-500/15 text-lime-700 dark:border-[#C8FF2E]/55 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                              : cand.meritStatus === 'HOLD'
                                ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'border-rose-500/45 bg-rose-500/12 text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {cand.meritStatus === 'IN' && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {cand.meritStatus === 'HOLD' && <AlertTriangle className="h-3.5 w-3.5" />}
                          {cand.meritStatus === 'OUT' && <XCircle className="h-3.5 w-3.5" />}
                          <span>{cand.meritLabel}</span>
                        </span>
                      </div>
                      <p className="mt-2 max-w-sm text-xs leading-relaxed text-text-soft">
                        {cand.meritSummary}
                      </p>
                    </td>
                  )}

                  {/* Actions: Code Citations + RP-4 + Human Review */}
                  <td className="px-4 py-4">
                    <div className="flex flex-col items-start gap-2">
                      <button
                        type="button"
                        onClick={() => openEvidence(cand)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-lime-600/45 bg-lime-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-lime-700 transition hover:bg-lime-500/20 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] dark:hover:bg-[#C8FF2E]/20"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>View Code Evidence</span>
                      </button>

                      <RP4ReceiptPill
                        hash={cand.rp4Hash}
                        anonymousId={cand.blindId}
                        timestamp={cand.rp4Timestamp}
                        eventType={cand.rp4Event}
                      />

                      {cand.flaggedForHumanReview && (
                        <Link
                          to="/reviewer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-600 hover:underline dark:text-amber-300"
                        >
                          <span>Adjudicate Contradiction</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Key Takeaway Strip */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="glass-surface rounded-2xl p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              False Negative Recovered
            </p>
            <p className="mt-1 font-display text-lg font-bold text-text-main">
              A7F3 (Tier-3): Rejected → 94% IN
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Click &ldquo;View Code Evidence&rdquo; → &ldquo;Edge cases | 4/5 handled&rdquo; to inspect highlighted lines 14–19.
            </p>
          </div>
          <div className="glass-surface rounded-2xl p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-500">
              Pedigree False Positive Blocked
            </p>
            <p className="mt-1 font-display text-lg font-bold text-text-main">
              C21B (Elite): Selected → 42% OUT
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Quadratic O(n²) scan and missing None/Unicode handling caught immediately under blind rubric grading.
            </p>
          </div>
          <div className="glass-surface rounded-2xl p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              Human-in-the-Loop Contradiction
            </p>
            <p className="mt-1 font-display text-lg font-bold text-text-main">
              9D40 (Elite): Selected → HOLD
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Code uses hash-set O(n), but quiz claimed O(n log n) sort — held safely for human adjudication in{' '}
              <Link to="/reviewer" className="font-semibold underline">
                /reviewer
              </Link>
              .
            </p>
          </div>
        </div>

        {/* Collapsible Fairness & Bias Audit + RP-4 Ledger Preview inside Zero-Login Tour */}
        {showBiasAudit && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-text-main">
              <Scale className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Fairness &amp; Bias Audit + Rings RP-4 Ledger (Zero-Login Preview)</span>
            </div>
            <FairnessBiasAuditTab />
          </div>
        )}

        {/* Footer Blind Shield Verification Strip */}
        <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-xs text-text-muted">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
            <span>
              Want to test full live Supabase hiring workflows? Sign in via{' '}
              <Link to="/login" className="font-semibold text-text-main underline">
                /login
              </Link>{' '}
              with one-click Applicant &amp; Company demo accounts.
            </span>
          </span>
          <Link
            to="/reviewer"
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
          >
            <span>Next: Human Review Queue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <CodeEvidenceDrawer
        open={Boolean(drawerEvidence)}
        evidence={drawerEvidence}
        onClose={() => setDrawerEvidence(null)}
      />
    </div>
  );
}
