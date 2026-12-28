import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  EyeOff,
  FileCheck2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';
import { APPLICANT_DEMO } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

type ApplicantTab = 'Profile' | 'Assignments' | 'Verification' | 'Results';

const TABS: ApplicantTab[] = ['Profile', 'Assignments', 'Verification', 'Results'];

const HIGHLIGHTS = [
  'Campaign-scoped anonymous ID (MI-XXXXXXXX)',
  '100-point rubric practical project submissions',
  '6-format verification quizzes (Bug Spotter, Code Trace & Trade-Off Matrix)',
  'Timed coding challenges unlocked after blind Stage 2 review',
];

export const ApplicantSection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();
  const [activeTab, setActiveTab] = useState<ApplicantTab>('Profile');

  return (
    <section id="for-applicants" className="relative py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, x: -20 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-5"
        >
          <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
            <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
            <span>For Applicants</span>
          </p>
          <h2 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
            Let Your Skills Speak First.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-muted">
            Prove ability through real assignments, interactive code diagnostics, and timed coding
            tests before your college name ever appears.
          </p>

          <div className="mt-6 overflow-hidden rounded-xl border border-line-subtle/20 bg-zinc-950">
            <img
              src="/assets/stage-candidate.jpg"
              alt="Engineer focused on solving a practical technical task in blind hiring mode"
              loading="lazy"
              className="h-44 w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
            />
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {HIGHLIGHTS.map((point) => (
              <li key={point} className="flex items-center gap-3 text-sm text-text-soft">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <MagneticButton
              variant="primary"
              size="lg"
              onClick={() => navigate('/register/applicant')}
            >
              <span>Join as Applicant</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </motion.div>

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 20 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-7"
        >
          <div className="overflow-hidden rounded-2xl border border-line-subtle/20 bg-bg-card/95 shadow-glass">
            {/* Compact App Header Strip */}
            <div className="flex items-center justify-between border-b border-line-subtle/15 bg-bg-secondary/80 px-5 py-2.5 font-mono text-[11px] text-text-muted">
              <span>Candidate Workspace • {APPLICANT_DEMO.candidateId}</span>
              <span className="text-lime-700 dark:text-[#C8FF2E]">{APPLICANT_DEMO.status}</span>
            </div>

            <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle/10 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1 font-mono text-xs font-semibold text-text-main">
                    <EyeOff className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    {APPLICANT_DEMO.candidateId}
                  </span>
                </div>
                <p className="mt-2 text-xs text-text-muted">
                  Anonymous ID • {APPLICANT_DEMO.collegeMasked}
                </p>
              </div>

              <div className="flex gap-4">
                <div className="rounded-lg border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-right">
                  <p className="text-[11px] text-text-muted">Rubric Score</p>
                  <p className="font-mono text-lg font-bold text-text-main">
                    <AnimatedCounter value={APPLICANT_DEMO.assignmentScore} suffix="/100" />
                  </p>
                </div>
                <div className="rounded-lg border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-right">
                  <p className="text-[11px] text-text-muted">Quiz Signal</p>
                  <p className="font-mono text-lg font-bold text-lime-700 dark:text-[#C8FF2E]">
                    <AnimatedCounter value={APPLICANT_DEMO.verificationScore} suffix="/100" />
                  </p>
                </div>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Applicant dashboard preview tabs"
              className="mt-5 flex flex-wrap gap-1 border-b border-line-subtle/15"
            >
              {TABS.map((tab) => {
                const selected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={selected}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      'relative -mb-px border-b-2 px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm',
                      selected
                        ? 'border-lime-600 text-text-main dark:border-[#C8FF2E] dark:text-[#C8FF2E]'
                        : 'border-transparent text-text-muted hover:border-line-subtle/30 hover:text-text-main'
                    )}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 min-h-[250px]">
              <AnimatePresence mode="wait">
                {activeTab === 'Profile' && (
                  <motion.div
                    key="Profile"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                        Skills
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {APPLICANT_DEMO.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-1.5 text-xs font-medium text-text-main"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                        <p className="text-xs text-text-muted">Role</p>
                        <p className="mt-1 font-display text-sm font-bold text-text-main">
                          {APPLICANT_DEMO.roleTitle}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                        <p className="text-xs text-text-muted">Privacy</p>
                        <p className="mt-1 text-sm font-semibold text-lime-700 dark:text-[#C8FF2E]">
                          Name &amp; College Masked
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'Assignments' && (
                  <motion.div
                    key="Assignments"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3"
                  >
                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Code2 className="h-5 w-5 text-text-main" />
                          <div>
                            <p className="text-sm font-bold text-text-main">
                              Customer Retention SQL Analysis
                            </p>
                            <p className="text-xs text-text-muted">
                              Scored on query accuracy &amp; clarity
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-bold text-lime-700 dark:text-[#C8FF2E]">
                          92/100
                        </span>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-line-subtle/10">
                        <div className="h-full w-[92%] rounded-full bg-gradient-to-r from-zinc-400 to-[#C8FF2E]" />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4 text-xs text-text-muted">
                      Files:{' '}
                      <span className="font-mono text-text-main">cohort_retention_pipeline.sql</span>,{' '}
                      <span className="font-mono text-text-main">churn_summary.ipynb</span>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'Verification' && (
                  <motion.div
                    key="Verification"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3"
                  >
                    <div className="rounded-2xl border border-[#C8FF2E]/30 bg-[#C8FF2E]/5 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E]">
                        <Sparkles className="h-4 w-4" />
                        <span>AI Follow-Up Question</span>
                      </div>
                      <p className="mt-2 text-sm text-text-main">
                        &ldquo;Why did you partition by signup_month on line 18, and how do null
                        timestamps affect the 90-day cohort?&rdquo;
                      </p>
                    </div>
                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-muted">Candidate Response</span>
                        <span className="font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">
                          88/100 Verified
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-text-soft">
                        Clear COALESCE fallback reasoning and accurate window boundary fix.
                      </p>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'Results' && (
                  <motion.div
                    key="Results"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="grid gap-3 sm:grid-cols-2"
                  >
                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                      <div className="flex items-center gap-2 text-xs text-text-muted">
                        <TrendingUp className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                        <span>Overall Score</span>
                      </div>
                      <p className="mt-2 font-mono text-2xl font-bold text-text-main">89.2 / 100</p>
                      <p className="mt-1 text-xs text-lime-700 dark:text-[#C8FF2E]">
                        Top cohort (Demo)
                      </p>
                    </div>
                    <div className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                      <div className="flex items-center gap-2 text-xs text-text-muted">
                        <FileCheck2 className="h-4 w-4 text-text-soft" />
                        <span>Stage</span>
                      </div>
                      <p className="mt-2 font-display text-lg font-bold text-text-main">
                        Under Evaluation
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        Reveals only on shortlist lock.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
