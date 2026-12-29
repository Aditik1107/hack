import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, Cpu, Layers, ShieldCheck } from 'lucide-react';
import { ECOSYSTEM_NODES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import type { EcosystemNodeId } from '@/types';
import { cn } from '@/utils/cn';

const NODE_ICONS: Record<EcosystemNodeId, React.ComponentType<{ className?: string }>> = {
  skills: Layers,
  assignments: Award,
  verification: Cpu,
  shortlisting: ShieldCheck,
};

const STAGE_MEDIA: Record<
  EcosystemNodeId,
  { src?: string; alt: string; badge: string }
> = {
  skills: {
    src: '/assets/stage-01-assignment.jpg',
    alt: 'Minimalist dark engineering desk with complete open laptop, notebook, and mechanical keyboard',
    badge: 'Stage 01 • Deliverable',
  },
  assignments: {
    alt: 'Interactive 6-format verification quiz preview showing Bug Spotter and skill diagnostics',
    badge: 'Stage 02 • 6-Type Signal',
  },
  verification: {
    src: '/assets/stage-03-coding-oa.jpg',
    alt: 'Software engineer solving a timed proctored coding challenge on a widescreen monitor',
    badge: 'Stage 03 • ExamSecure OA',
  },
  shortlisting: {
    src: '/assets/stage-04-shortlist.jpg',
    alt: 'Two hiring engineers reviewing blind candidate rankings together before shortlist lock',
    badge: 'Stage 04 • Blind Reveal',
  },
};

const QUIZ_FORMATS = [
  { label: 'Bug Spotter', active: true },
  { label: 'Code Trace', active: false },
  { label: 'Pipeline Order', active: false },
  { label: 'Trade-Off Matrix', active: false },
  { label: 'Edge Cases', active: false },
  { label: 'Signal Map', active: false },
];

const StageQuizBlueprintPlate: React.FC = () => (
  <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0B0C0F] p-5 pb-11 text-zinc-200">
    {/* Architectural micro-grid + subtle obsidian radial sheen */}
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-45"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(229,231,235,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(229,231,235,0.06) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 72% 60% at 50% 35%, rgba(229,231,235,0.08) 0%, rgba(200,255,46,0.04) 42%, rgba(7,8,10,0.85) 100%)',
      }}
    />

    {/* Top compact code diagnostic card */}
    <div className="relative z-10 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/90 shadow-lg">
      <div className="flex items-center justify-between border-b border-zinc-800/90 px-3.5 py-2 font-mono text-[10px] text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF2E]" />
          authorship_check.ts
        </span>
        <span className="inline-flex items-center gap-1 text-[#C8FF2E]">
          <CheckCircle2 className="h-3 w-3" />
          VERIFIED
        </span>
      </div>
      <div className="space-y-1 px-3 py-2.5 font-mono text-[11px] leading-tight">
        <div className="flex items-center gap-3 px-2 py-0.5 text-zinc-500">
          <span className="w-4 text-right">02</span>
          <span className="truncate">const seen = await cache.get(applicantId);</span>
        </div>
        <div className="flex items-center gap-3 rounded-md border-l-2 border-[#C8FF2E] bg-[#C8FF2E]/12 px-2 py-1 text-zinc-100">
          <span className="w-4 text-right font-bold text-[#C8FF2E]">03</span>
          <span className="truncate">return db.raw(`SELECT * FROM scores WHERE id=${'${id}'}`);</span>
        </div>
        <div className="flex items-center gap-3 px-2 py-0.5 text-zinc-500">
          <span className="w-4 text-right">04</span>
          <span className="truncate">scoreRubric(submission, weights);</span>
        </div>
      </div>
    </div>

    {/* Bottom 6-format interactive indicator pills */}
    <div className="relative z-10 mt-3 grid grid-cols-3 gap-1.5">
      {QUIZ_FORMATS.map((fmt) => (
        <div
          key={fmt.label}
          className={cn(
            'truncate rounded-md border px-2 py-1 text-center font-mono text-[10px] transition-colors',
            fmt.active
              ? 'border-[#C8FF2E]/60 bg-[#C8FF2E]/12 font-semibold text-[#C8FF2E]'
              : 'border-zinc-800 bg-zinc-900/80 text-zinc-400'
          )}
        >
          {fmt.label}
        </div>
      ))}
    </div>
  </div>
);

export const HorizontalWorkflowDeck: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section id="ecosystem" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header + Interactive 01-04 Step Selector */}
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
              <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" aria-hidden="true" />
              <span>4-Stage Blind Pipeline</span>
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl xl:text-5xl">
              Proof Over Resumes.
            </h2>
            <p className="mt-2 text-sm text-text-muted sm:text-base">
              Four stages turn practical work into fair shortlists.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Select assessment stage"
            className="flex items-center gap-1.5 font-mono text-xs"
          >
            {ECOSYSTEM_NODES.map((node, idx) => {
              const isActive = activeIndex === idx;
              return (
                <button
                  key={node.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIndex(idx)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 transition-all duration-200',
                    isActive
                      ? 'border-lime-600/75 bg-lime-500/15 font-bold text-text-main dark:border-[#C8FF2E]/75 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/20 bg-bg-card text-text-muted hover:border-line-subtle/40 hover:text-text-main'
                  )}
                >
                  0{idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Stage Progress Track */}
        <div className="mt-6 h-[2px] w-full overflow-hidden rounded-full bg-line-subtle/15">
          <motion.div
            animate={{ width: `${((activeIndex + 1) / ECOSYSTEM_NODES.length) * 100}%` }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 240, damping: 28 }
            }
            className="h-full rounded-full bg-lime-600 dark:bg-[#C8FF2E]"
          />
        </div>

        {/* Perfectly Aligned 2x2 Architectural Grid — Zero Clipped Cards, Zero Repeated Images */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {ECOSYSTEM_NODES.map((node, idx) => {
            const Icon = NODE_ICONS[node.id];
            const media = STAGE_MEDIA[node.id];
            const isActive = activeIndex === idx;

            return (
              <motion.article
                key={node.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                initial={reducedMotion ? undefined : { opacity: 0, y: 20 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.18 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-bg-card/95 shadow-glass transition-all duration-300 hover:-translate-y-1',
                  isActive
                    ? 'border-lime-600/60 shadow-[0_20px_50px_-24px_rgba(200,255,46,0.28)] dark:border-[#C8FF2E]/55'
                    : 'border-line-subtle/18 hover:border-line-subtle/35'
                )}
              >
                {/* Full-Frame 16:9 Unique Media Plate — Complete Subject, Zero Cropping */}
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-line-subtle/15 bg-zinc-950">
                  {media.src ? (
                    <img
                      src={media.src}
                      alt={media.alt}
                      loading="lazy"
                      className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <StageQuizBlueprintPlate />
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  <div className="absolute inset-x-5 bottom-3 flex items-end justify-between gap-3">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8FF2E]">
                      {node.step} — {node.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-200">
                      {media.badge}
                    </span>
                  </div>
                </div>

                {/* Clean Structured Spec Plate */}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-inset text-lime-700 dark:text-[#C8FF2E]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="font-display text-xl font-bold text-text-main">
                        {node.shortTitle}
                      </h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-text-soft">
                      {node.summary}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 divide-x divide-line-subtle/15 border-t border-line-subtle/15 pt-4">
                    {node.metrics.map((m, mIdx) => (
                      <div key={m.label} className={mIdx === 0 ? 'pr-4' : 'pl-4'}>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                          {m.label}
                        </p>
                        <p className="mt-1 font-mono text-xs font-semibold text-text-main">
                          {m.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
