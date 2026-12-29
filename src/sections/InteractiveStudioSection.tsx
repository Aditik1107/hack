import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Bug,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  SlidersHorizontal,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { COMPANY_DEMO_CANDIDATES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

const MINI_BUG_LINES = [
  { no: 1, code: 'async function recordApplication(db, req) {' },
  { no: 2, code: '  const dup = await db.findOne({ id: req.campaignId });' },
  { no: 3, code: '  if (dup) return dup;' },
  { no: 4, code: '  const sql = `INSERT INTO apps VALUES (\'${req.note}\')`;' },
  { no: 5, code: '  return await db.rawQuery(sql);' },
];

export const InteractiveStudioSection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement | null>(null);

  // Reversible scroll-driven appear & fade animation for Page 2 App Frame
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 96%', 'end 6%'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 25, mass: 0.45 });

  const appScale = useTransform(smooth, [0, 0.22, 0.82, 1], [0.9, 1, 1, 0.96]);
  const appRotateX = useTransform(smooth, [0, 0.24, 0.84, 1], [10, 0, 0, -3]);
  const appY = useTransform(smooth, [0, 0.22, 0.82, 1], [68, 0, 0, -36]);
  const appOpacity = useTransform(smooth, [0, 0.18, 0.84, 1], [0.12, 1, 1, 0.15]);

  const [mode, setMode] = useState<'candidate' | 'company'>('candidate');
  const [clickedLine, setClickedLine] = useState<number | null>(null);
  const bugSolved = clickedLine === 4;

  const [weights, setWeights] = useState({ assignment: 45, quiz: 30, oa: 25 });
  const [shortlistLocked, setShortlistLocked] = useState(false);

  const rankedCandidates = useMemo(() => {
    const total = Math.max(1, weights.assignment + weights.quiz + weights.oa);
    const oaScores: Record<string, number> = {
      'MI-DA-1048': 91,
      'MI-DA-1091': 94,
      'MI-DA-1124': 86,
    };

    return COMPANY_DEMO_CANDIDATES.filter((c) => oaScores[c.candidateId] !== undefined)
      .map((c) => {
        const oa = oaScores[c.candidateId];
        const weighted =
          (c.assignment * weights.assignment +
            c.verification * weights.quiz +
            oa * weights.oa) /
          total;
        return { ...c, oa, weighted };
      })
      .sort((a, b) => b.weighted - a.weighted);
  }, [weights]);

  return (
    <section
      ref={sectionRef}
      id="studio-3d"
      className="relative z-[1] bg-gradient-to-b from-[#FAFAFC] via-[#FAFAFC]/92 to-bg-secondary/45 pt-14 pb-16 sm:pt-20 sm:pb-24 dark:from-[#07080A] dark:via-[#07080A]/90 dark:to-bg-secondary/45"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Clean Minimal Header + Candidate / Company Switch */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 24 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end"
        >
          <div>
            <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
              <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" aria-hidden="true" />
              <span>Live Interactive Demo</span>
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
              Try MeritIQ in 10 Seconds.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Choose interactive demo mode"
            className="inline-flex rounded-xl border border-line-subtle/20 bg-bg-card p-1 shadow-glass"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'candidate'}
              onClick={() => setMode('candidate')}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                mode === 'candidate'
                  ? 'bg-zinc-950 text-white dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                  : 'text-text-muted hover:text-text-main'
              )}
            >
              <UserCheck className="h-4 w-4" />
              <span>Candidate</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'company'}
              onClick={() => setMode('company')}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm',
                mode === 'company'
                  ? 'bg-zinc-950 text-white dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                  : 'text-text-muted hover:text-text-main'
              )}
            >
              <Building2 className="h-4 w-4" />
              <span>Company</span>
            </button>
          </div>
        </motion.div>

        {/* Scroll-Driven App Window Frame (appears on enter, gently fades on exit) */}
        <div className="mt-8" style={{ perspective: '1400px' }}>
          <motion.div
            style={
              reducedMotion
                ? undefined
                : {
                    scale: appScale,
                    rotateX: appRotateX,
                    y: appY,
                    opacity: appOpacity,
                    transformOrigin: '50% 0%',
                  }
            }
            className="overflow-hidden rounded-2xl border border-line-subtle/20 bg-bg-card/95 shadow-glass will-change-transform"
          >
            {/* App Titlebar Chrome */}
            <div className="flex items-center justify-between gap-3 border-b border-line-subtle/15 bg-bg-secondary/90 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                </div>
                <span className="font-mono text-[11px] text-text-muted">
                  meritiq.vercel.app / {mode === 'candidate' ? 'bug-spotter' : 'blind-ranking'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                Interactive
              </span>
            </div>

            <AnimatePresence mode="wait">
              {mode === 'candidate' ? (
                <motion.div
                  key="candidate-demo"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="grid divide-y divide-line-subtle/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0"
                >
                  {/* Left: Editorial Photo + Live Blind Pass Readout */}
                  <div className="flex flex-col justify-between bg-bg-secondary/50 p-5 sm:p-6 lg:col-span-5">
                    <div className="space-y-4">
                      <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line-subtle/15 bg-zinc-950">
                        <img
                          src="/assets/studio-candidate.jpg"
                          alt="Software engineer solving a blind assessment in a minimalist studio"
                          loading="lazy"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>

                      <div className="rounded-xl border border-line-subtle/15 bg-bg-card p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-mono font-bold text-text-main">
                            <EyeOff className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                            MI-AP-1048
                          </span>
                          <span className="font-mono text-[11px] text-text-muted">
                            Identity Masked
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-text-muted">Debugging Signal</span>
                            <span className="font-mono font-bold text-lime-700 dark:text-[#C8FF2E]">
                              {bugSolved ? '100%' : 'Waiting'}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line-subtle/15">
                            <motion.div
                              animate={{ width: bugSolved ? '100%' : '12%' }}
                              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                              className="h-full rounded-full bg-lime-600 dark:bg-[#C8FF2E]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/register/applicant')}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                    >
                      <span>Start as Candidate</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Right: Clean Interactive Bug Spotter */}
                  <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-7">
                    <div>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                        <Bug className="h-3.5 w-3.5" />
                        Stage 2 Quiz • Click the Buggy Line
                      </span>
                      <h3 className="mt-2 font-display text-xl font-bold text-text-main">
                        Spot the SQL Security Defect
                      </h3>

                      <div className="mt-4 overflow-hidden rounded-xl border border-line-subtle/20 bg-zinc-950 font-mono text-xs">
                        <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2 text-[10px] text-zinc-400">
                          <span>recordApplication.js</span>
                          <span>{bugSolved ? 'VERIFIED ✓' : 'Click any line'}</span>
                        </div>
                        <div className="divide-y divide-zinc-900 py-1">
                          {MINI_BUG_LINES.map((line) => {
                            const selected = clickedLine === line.no;
                            const isCorrect = selected && line.no === 4;
                            const isWrong = selected && line.no !== 4;
                            return (
                              <button
                                key={line.no}
                                type="button"
                                onClick={() => setClickedLine(line.no)}
                                className={cn(
                                  'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors',
                                  isCorrect
                                    ? 'border-l-4 border-[#C8FF2E] bg-[#C8FF2E]/15 text-white'
                                    : isWrong
                                      ? 'border-l-4 border-zinc-400 bg-white/10 text-zinc-100'
                                      : 'border-l-4 border-transparent text-zinc-300 hover:bg-zinc-900'
                                )}
                              >
                                <span
                                  className={cn(
                                    'w-4 shrink-0 text-right text-[11px]',
                                    isCorrect ? 'font-bold text-[#C8FF2E]' : 'text-zinc-500'
                                  )}
                                >
                                  {line.no}
                                </span>
                                <code className="truncate">{line.code}</code>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <AnimatePresence mode="wait">
                        {clickedLine !== null && (
                          <motion.div
                            key={bugSolved ? 'solved' : `try-${clickedLine}`}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            className={cn(
                              'mt-3 rounded-xl border p-3 text-xs',
                              bugSolved
                                ? 'border-lime-600/40 bg-lime-500/10 text-text-main dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10'
                                : 'border-line-subtle/30 bg-bg-inset text-text-soft'
                            )}
                          >
                            {bugSolved ? (
                              <span className="inline-flex items-center gap-2 font-semibold">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                                Correct — Line 4 interpolates untrusted input into raw SQL.
                              </span>
                            ) : (
                              <span>Check which line builds raw SQL directly from user input.</span>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="company-demo"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="grid divide-y divide-line-subtle/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0"
                >
                  {/* Left: Tactile Weight Controls + Editorial Team Photo */}
                  <div className="flex flex-col justify-between bg-bg-secondary/50 p-5 sm:p-6 lg:col-span-5">
                    <div className="space-y-4">
                      <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line-subtle/15 bg-zinc-950">
                        <img
                          src="/assets/studio-company.jpg"
                          alt="Hiring manager and senior engineer reviewing blind rubrics together"
                          loading="lazy"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>

                      <div className="space-y-2.5">
                        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Drag Weights to Re-Rank
                        </p>
                        {(
                          [
                            { key: 'assignment', label: 'Rubric Task' },
                            { key: 'quiz', label: '6-Type Quiz' },
                            { key: 'oa', label: 'Coding OA' },
                          ] as const
                        ).map((slider) => (
                          <label
                            key={slider.key}
                            className="block rounded-lg border border-line-subtle/15 bg-bg-card px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between font-mono text-[11px]">
                              <span className="text-text-muted">{slider.label}</span>
                              <span className="font-bold text-text-main">
                                {weights[slider.key]}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={80}
                              step={5}
                              value={weights[slider.key]}
                              onChange={(e) =>
                                setWeights((prev) => ({
                                  ...prev,
                                  [slider.key]: Number(e.target.value),
                                }))
                              }
                              className="mt-1.5 w-full cursor-pointer accent-lime-600 dark:accent-[#C8FF2E]"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/register/company')}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                    >
                      <span>Launch Blind Campaign</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Right: Live Re-Ordering Anonymous Queue */}
                  <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-xl font-bold text-text-main">
                          Blind Candidate Rankings
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShortlistLocked((prev) => !prev)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition',
                            shortlistLocked
                              ? 'border-[#C8FF2E]/70 bg-[#C8FF2E] text-[#090A0B]'
                              : 'border-line-subtle/25 bg-bg-inset text-text-main hover:border-[#C8FF2E]/60'
                          )}
                        >
                          {shortlistLocked ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" />
                              <span>Revealed (Reset)</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              <span>Lock &amp; Reveal</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        {rankedCandidates.map((cand, idx) => (
                          <motion.div
                            key={cand.candidateId}
                            layout
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs',
                              idx === 0
                                ? 'border-lime-600/45 bg-lime-500/[0.08] dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/[0.07]'
                                : 'border-line-subtle/15 bg-bg-inset/60'
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs font-bold text-text-muted">
                                #{idx + 1}
                              </span>
                              <div>
                                <p className="font-mono font-bold text-text-main">
                                  {cand.candidateId}
                                </p>
                                {shortlistLocked ? (
                                  <p className="inline-flex items-center gap-1 text-[11px] text-lime-700 dark:text-[#C8FF2E]">
                                    <Eye className="h-3 w-3" />
                                    <span>
                                      {cand.revealedName} • {cand.revealedCollege}
                                    </span>
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-text-muted">
                                    Rubric {cand.assignment} • Quiz {cand.verification} • OA{' '}
                                    {cand.oa}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-mono text-base font-bold text-lime-700 dark:text-[#C8FF2E]">
                              {cand.weighted.toFixed(1)}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
