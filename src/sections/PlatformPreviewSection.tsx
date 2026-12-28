import React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Code2,
  EyeOff,
  FileCheck2,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { COMPANY_DEMO_CANDIDATES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const PREVIEW_SIGNALS = [
  { label: 'Debugging (Bug Spotter)', pct: 100 },
  { label: 'Security (Multi-Select)', pct: 100 },
  { label: 'Complexity (Code Trace)', pct: 92 },
  { label: 'Sequencing (Pipeline Order)', pct: 88 },
];

const PIPELINE_STAGES = [
  { code: 'S1', name: 'Rubric Assignment', status: '92 / 100', done: true },
  { code: 'S2', name: '6-Format Quiz', status: '88% Signal', done: true },
  { code: 'S3', name: 'Timed Coding OA', status: 'Unlocked', done: false },
  { code: 'S4', name: 'Post-OA Defense', status: 'Queued', done: false },
];

interface PlatformPreviewSectionProps {
  standalone?: boolean;
}

export const PlatformPreviewSection: React.FC<PlatformPreviewSectionProps> = ({
  standalone = false,
}) => {
  const reducedMotion = useReducedMotionPreference();
  const previewRows = COMPANY_DEMO_CANDIDATES.slice(0, 3);

  return (
    <section
      id="platform-preview"
      className={
        standalone
          ? 'relative min-h-screen pt-28 pb-20 sm:pt-32 sm:pb-24'
          : 'relative bg-bg-secondary/45 py-20 backdrop-blur-[2px] sm:py-24'
      }
    >
      {!standalone && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
        />
      )}

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Platform Preview"
          title="Inside the Blind Review Console."
          subtitle="Compare rubric scores, 6-format verification signals, and ExamSecure OA progress before identities unlock."
        />

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 overflow-hidden rounded-2xl border border-line-subtle/20 bg-bg-card/95 shadow-glass backdrop-blur-md"
        >
          {/* Application Window Chrome */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/15 bg-bg-secondary/90 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                <span className="h-2.5 w-2.5 rounded-full bg-lime-600/80 dark:bg-[#C8FF2E]/80" />
              </div>
              <span className="font-mono text-[11px] font-medium text-text-muted">
                meritiq.vercel.app / company / blind-review
              </span>
            </div>

            <div className="flex items-center gap-4 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-text-soft">
                <EyeOff className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                Names &amp; Colleges Masked
              </span>
              <span className="hidden items-center gap-1.5 text-text-muted sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                SHA-256 Proctoring Active
              </span>
            </div>
          </div>

          {/* Two-Column Structured Workspace Preview */}
          <div className="grid divide-y divide-line-subtle/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left: Blind Candidate Evidence Table */}
            <div className="p-5 sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
                    Blind Evaluation Queue • Junior Data Analyst
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-text-main">
                    Evidence-Ranked Candidates (Demo Data)
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-lime-700 dark:text-[#C8FF2E]">
                  <Lock className="h-3.5 w-3.5" />
                  Pre-Shortlist Blind Mode
                </span>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-line-subtle/15 bg-bg-inset/75">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="border-b border-line-subtle/15 font-mono text-[10px] uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="px-3.5 py-2.5">Blind ID</th>
                      <th className="px-3.5 py-2.5">Rubric</th>
                      <th className="px-3.5 py-2.5">6-Type Quiz</th>
                      <th className="px-3.5 py-2.5">Overall</th>
                      <th className="px-3.5 py-2.5 text-right">OA Gate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle/10 font-mono">
                    {previewRows.map((row, idx) => (
                      <tr
                        key={row.candidateId}
                        className={idx === 0 ? 'bg-lime-500/[0.06] dark:bg-[#C8FF2E]/[0.06]' : ''}
                      >
                        <td className="px-3.5 py-3">
                          <div className="font-semibold text-text-main">{row.candidateId}</div>
                          <div className="font-sans text-[11px] text-text-muted">
                            {row.topSkill}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-text-soft">{row.assignment}/100</td>
                        <td className="px-3.5 py-3 text-text-soft">{row.verification}%</td>
                        <td className="px-3.5 py-3 font-bold text-lime-700 dark:text-[#C8FF2E]">
                          {row.overall.toFixed(1)}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <span
                            className={
                              row.shortlisted
                                ? 'text-[11px] font-semibold text-lime-700 dark:text-[#C8FF2E]'
                                : 'text-[11px] text-text-muted'
                            }
                          >
                            {row.shortlisted ? 'OA Unlocked' : 'In Review'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 4-Stage Pipeline Progression Bar */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PIPELINE_STAGES.map((st) => (
                  <div
                    key={st.code}
                    className="rounded-lg border border-line-subtle/15 bg-bg-inset/60 px-3 py-2 text-left"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-text-muted">
                      <span>{st.code}</span>
                      {st.done ? (
                        <CheckCircle2 className="h-3 w-3 text-lime-700 dark:text-[#C8FF2E]" />
                      ) : (
                        <Code2 className="h-3 w-3 text-text-muted" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-[11px] font-semibold text-text-main">
                      {st.name}
                    </p>
                    <p className="font-mono text-[10px] text-text-muted">{st.status}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Extracted Candidate Intelligence Profile */}
            <div className="flex flex-col justify-between bg-bg-secondary/50 p-5 sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-text-main">
                    <Terminal className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    Extracted Signal • MI-DA-1048
                  </span>
                  <span className="font-mono text-xs font-bold text-lime-700 dark:text-[#C8FF2E]">
                    Trust 98%
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {PREVIEW_SIGNALS.map((sig) => (
                    <div key={sig.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-soft">{sig.label}</span>
                        <span className="font-mono font-semibold text-text-main">{sig.pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line-subtle/15">
                        <div
                          className="h-full rounded-full bg-zinc-900 dark:bg-[#C8FF2E]"
                          style={{ width: `${sig.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-line-subtle/15 bg-bg-card p-3.5 text-left">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>Bug Spotter Claim Verified</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-text-soft">
                  Flagged line 4 raw SQL interpolation and proposed parameterized placeholders with
                  an atomic unique constraint on retry.
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
