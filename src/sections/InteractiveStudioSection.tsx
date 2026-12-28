import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Bug,
  Building2,
  CheckCircle2,
  Eye,
  Lock,
  RotateCw,
  SlidersHorizontal,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { COMPANY_DEMO_CANDIDATES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

const MeritArtifactCanvas = lazy(() =>
  import('@/components/three/MeritArtifactCanvas').then((m) => ({
    default: m.MeritArtifactCanvas,
  }))
);

const MINI_BUG_LINES = [
  { no: 1, code: 'async function recordApplication(db, req) {' },
  { no: 2, code: '  const dup = await db.findOne({ id: req.campaignId });' },
  { no: 3, code: '  if (dup) return dup;' },
  { no: 4, code: '  const sql = `INSERT INTO apps VALUES (\'${req.note}\')`;' },
  { no: 5, code: '  return await db.rawQuery(sql);' },
];

export const InteractiveStudioSection: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement | null>(null);

  // Scroll-driven app appearance animation as user scrolls from Hero into Page 2
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 96%', 'start 22%'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 115,
    damping: 24,
    mass: 0.5,
  });
  const appScale = useTransform(smoothProgress, [0, 1], [0.89, 1]);
  const appRotateX = useTransform(smoothProgress, [0, 1], [12, 0]);
  const appY = useTransform(smoothProgress, [0, 1], [76, 0]);
  const appOpacity = useTransform(smoothProgress, [0, 0.72, 1], [0.18, 0.92, 1]);

  const [mode, setMode] = useState<'candidate' | 'company'>('candidate');

  // Candidate playground state
  const [cardFlipped, setCardFlipped] = useState(false);
  const [clickedLine, setClickedLine] = useState<number | null>(null);
  const bugSolved = clickedLine === 4;

  // Company calibration lab state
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

  const handleSelectBugLine = (lineNo: number) => {
    setClickedLine(lineNo);
    if (lineNo === 4) {
      setCardFlipped(true);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="studio-3d"
      className="relative z-[1] -mt-12 bg-gradient-to-b from-[#FAFAFC] via-[#FAFAFC]/92 to-bg-secondary/45 pt-16 pb-16 sm:pt-20 sm:pb-24 dark:from-[#07080A] dark:via-[#07080A]/90 dark:to-bg-secondary/45"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Interactive Studio Header + Role Switcher (animated rise on scroll) */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 28 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
              <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" aria-hidden="true" />
              <span>Interactive 3D Studio</span>
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl lg:text-5xl">
              Try MeritIQ Before Signing Up.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-muted sm:text-base">
              Switch between candidate and recruiter controls. Drag the 3D hardware object, test a
              real Bug Spotter prompt, or adjust rubric weights to re-rank anonymous profiles live.
            </p>
          </div>

          {/* Tactile Dual-Perspective Switch */}
          <div
            role="tablist"
            aria-label="Choose interactive studio perspective"
            className="inline-flex rounded-xl border border-line-subtle/20 bg-bg-card p-1 shadow-glass"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'candidate'}
              onClick={() => setMode('candidate')}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm',
                mode === 'candidate'
                  ? 'bg-zinc-950 text-white dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                  : 'text-text-muted hover:text-text-main'
              )}
            >
              <UserCheck className="h-4 w-4" />
              <span>Candidate Mode</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'company'}
              onClick={() => setMode('company')}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm',
                mode === 'company'
                  ? 'bg-zinc-950 text-white dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                  : 'text-text-muted hover:text-text-main'
              )}
            >
              <Building2 className="h-4 w-4" />
              <span>Company Mode</span>
            </button>
          </div>
        </motion.div>

        {/* Main Split 3D + Playable Sandbox App Frame with scroll-linked 3D app emergence */}
        <div className="mt-10" style={{ perspective: '1400px' }}>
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
            {/* App Window Chrome Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/15 bg-bg-secondary/90 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-line-subtle/30" />
                  <span className="h-2.5 w-2.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                </div>
                <span className="font-mono text-[11px] text-text-muted">
                  meritiq.vercel.app / {mode === 'candidate' ? 'candidate-sandbox' : 'company-calibrator'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                Live Interactive App
              </span>
            </div>

            <div className="grid divide-y divide-line-subtle/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* LEFT: Live Interactive Three.js 3D Hardware Artifact */}
            <div className="relative flex flex-col justify-between bg-bg-secondary/60 p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="uppercase tracking-[0.16em] text-text-muted">
                  {mode === 'candidate'
                    ? '3D Artifact • Blind Identity Pass'
                    : '3D Artifact • Rubric Calibration Plinth'}
                </span>
                <span className="text-lime-700 dark:text-[#C8FF2E]">Drag to Orbit 3D</span>
              </div>

              <Suspense
                fallback={
                  <div className="flex h-[320px] items-center justify-center font-mono text-xs text-text-muted sm:h-[380px]">
                    Loading interactive 3D artifact...
                  </div>
                }
              >
                <MeritArtifactCanvas
                  mode={mode}
                  isDark={isDark}
                  flipped={cardFlipped}
                  bugSolved={bugSolved}
                  weights={weights}
                  shortlistLocked={shortlistLocked}
                  onCardClick={() => setCardFlipped((prev) => !prev)}
                />
              </Suspense>

              {/* Bottom 3D Interactive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/15 pt-4 text-xs">
                {mode === 'candidate' ? (
                  <>
                    <div className="font-mono text-[11px] text-text-muted">
                      Face:{' '}
                      <strong className="text-text-main">
                        {cardFlipped ? 'Rear — Verified Signal Bars' : 'Front — Identity Shield'}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCardFlipped((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle/25 bg-bg-card px-3 py-1.5 font-mono text-[11px] font-semibold text-text-main transition hover:border-lime-600/60 dark:hover:border-[#C8FF2E]/60"
                    >
                      <RotateCw className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                      <span>Flip 3D Pass 180°</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-[11px] text-text-muted">
                      Columns respond live to your rubric sliders
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-lime-700 dark:text-[#C8FF2E]">
                      {shortlistLocked ? 'Vault Core: Unlocked' : 'Vault Core: Blind Sealed'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* RIGHT: Playable Interactive Mini-Experience */}
            <div className="p-5 sm:p-7 lg:col-span-6">
              <AnimatePresence mode="wait">
                {mode === 'candidate' ? (
                  <motion.div
                    key="candidate-lab"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 10 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className="flex h-full flex-col justify-between space-y-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                          <Bug className="h-3.5 w-3.5" />
                          10-Second Interactive Bug Spotter
                        </span>
                        <span className="font-mono text-[11px] text-text-muted">
                          Real Stage 2 Format
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-xl font-bold text-text-main">
                        Click the Line With the Security Bug
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-text-muted">
                        Spot the defect to watch your 3D Blind Pass verify and flip to reveal its
                        raised skill signal bars.
                      </p>

                      {/* Clickable Mini Code Editor */}
                      <div className="mt-4 overflow-hidden rounded-xl border border-line-subtle/20 bg-zinc-950 font-mono text-xs">
                        <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2 text-[10px] text-zinc-400">
                          <span>recordApplication.js</span>
                          <span>
                            {bugSolved
                              ? 'LINE 4 VERIFIED ✓'
                              : clickedLine
                                ? `Line ${clickedLine} checked — try again`
                                : 'Tap any line below'}
                          </span>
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
                                onClick={() => handleSelectBugLine(line.no)}
                                className={cn(
                                  'flex w-full items-center gap-3 px-3.5 py-2 text-left transition-colors',
                                  isCorrect
                                    ? 'border-l-4 border-[#C8FF2E] bg-[#C8FF2E]/15 text-white'
                                    : isWrong
                                      ? 'border-l-4 border-amber-400 bg-amber-500/10 text-zinc-200'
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

                      {clickedLine !== null && (
                        <div
                          className={cn(
                            'mt-3 rounded-xl border p-3 text-xs',
                            bugSolved
                              ? 'border-lime-600/40 bg-lime-500/10 text-text-main dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10'
                              : 'border-amber-500/35 bg-amber-500/10 text-text-main'
                          )}
                        >
                          {bugSolved ? (
                            <div className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                              <div>
                                <p className="font-semibold">
                                  Spot-on — Line 4 interpolates untrusted input into raw SQL.
                                </p>
                                <p className="mt-0.5 text-text-muted">
                                  Debugging Signal: 100%. Your 3D Blind Pass just flipped and lit up
                                  its verification bar without ever revealing your college name.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <p className="text-text-soft">
                              Not Line {clickedLine} — look closely at which line builds a raw SQL
                              query string directly from <code className="font-mono">req.note</code>.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Editorial Studio Thumbnail + Action */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle/15 pt-4">
                      <div className="flex items-center gap-3">
                        <img
                          src="/assets/stage-candidate.jpg"
                          alt="Focused engineer working on practical assessment"
                          className="h-11 w-16 rounded-lg border border-line-subtle/20 object-cover"
                          loading="lazy"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-text-main">Blind ID: MI-AP-1048</p>
                          <p className="text-text-muted">Skills proved before identity reveal</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/register/applicant')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                      >
                        <span>Start as Candidate</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="company-lab"
                    initial={reducedMotion ? undefined : { opacity: 0, y: 10 }}
                    animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className="flex h-full flex-col justify-between space-y-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Live Rubric Weight Calibrator
                        </span>
                        <button
                          type="button"
                          onClick={() => setShortlistLocked((prev) => !prev)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-[11px] font-semibold transition',
                            shortlistLocked
                              ? 'border-[#C8FF2E]/70 bg-[#C8FF2E] text-[#090A0B]'
                              : 'border-line-subtle/25 bg-bg-inset text-text-main hover:border-[#C8FF2E]/60'
                          )}
                        >
                          {shortlistLocked ? (
                            <>
                              <Unlock className="h-3 w-3" />
                              <span>Revealed (Reset)</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              <span>Lock Shortlist &amp; Reveal</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Tactile Sliders that physically animate the 3D barometer columns */}
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        {(
                          [
                            { key: 'assignment', label: 'Rubric Task' },
                            { key: 'quiz', label: '6-Type Quiz' },
                            { key: 'oa', label: 'Coding OA' },
                          ] as const
                        ).map((slider) => (
                          <label
                            key={slider.key}
                            className="rounded-xl border border-line-subtle/15 bg-bg-inset/75 p-3 text-xs"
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
                              className="mt-2 w-full cursor-pointer accent-lime-600 dark:accent-[#C8FF2E]"
                            />
                          </label>
                        ))}
                      </div>

                      {/* Live Re-Ranking Candidate Stack */}
                      <div className="mt-4 space-y-2">
                        {rankedCandidates.map((cand, idx) => (
                          <motion.div
                            key={cand.candidateId}
                            layout
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs',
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
                            <span className="font-mono text-sm font-bold text-lime-700 dark:text-[#C8FF2E]">
                              {cand.weighted.toFixed(1)}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    {/* Editorial Team Photo + Action */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle/15 pt-4">
                      <div className="flex items-center gap-3">
                        <img
                          src="/assets/stage-team.jpg"
                          alt="Engineering hiring team reviewing blind candidate scores"
                          className="h-11 w-16 rounded-lg border border-line-subtle/20 object-cover"
                          loading="lazy"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-text-main">Human-Led Shortlists</p>
                          <p className="text-text-muted">Names unlock only on shortlist lock</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/register/company')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                      >
                        <span>Launch Blind Campaign</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
