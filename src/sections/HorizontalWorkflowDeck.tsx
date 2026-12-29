import React, { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Award, ChevronLeft, ChevronRight, Cpu, Layers, ShieldCheck } from 'lucide-react';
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
  { src: string; alt: string; caption: string; badge: string }
> = {
  skills: {
    src: '/assets/stage-workspace.jpg',
    alt: 'Minimalist engineering desk representing practical project assignments',
    caption: 'GitHub repos, SQL notebooks, or live demos graded on 100-point weighted rubrics.',
    badge: 'Stage 01 • Deliverable',
  },
  assignments: {
    src: '/assets/stage-candidate.jpg',
    alt: 'Developer focused on solving an interactive code verification quiz',
    caption: 'Interactive Bug Spotter, Code Output Trace, Pipeline Ordering & Trade-Off Matrix.',
    badge: 'Stage 02 • 6-Type Signal',
  },
  verification: {
    src: '/assets/stage-workspace.jpg',
    alt: 'Timed ExamSecure proctored coding environment',
    caption: 'Company-unlocked timed coding OA with sandboxed visible + hidden server tests.',
    badge: 'Stage 03 • ExamSecure OA',
  },
  shortlisting: {
    src: '/assets/stage-team.jpg',
    alt: 'Hiring engineers reviewing blind rankings and locking final shortlist',
    caption: 'Inspect SHA-256 integrity logs and lock the final shortlist before names reveal.',
    badge: 'Stage 04 • Blind Reveal',
  },
};

export const HorizontalWorkflowDeck: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const mobileRailRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  // Envelope scroll spans entering from below through unpinning & exiting above
  const { scrollYProgress: envelopeProgress } = useScroll({
    target: trackRef,
    offset: ['start 95%', 'end 5%'],
  });

  // Slide 4 cards smoothly horizontally while keeping all 4 pinned stages at full clarity
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-44%']);
  const progressScaleX = useTransform(scrollYProgress, [0, 1], [0.06, 1]);
  const deckOpacity = useTransform(envelopeProgress, [0, 0.16, 0.84, 1], [0.12, 1, 1, 0.14]);
  const deckScale = useTransform(envelopeProgress, [0, 0.18, 0.84, 1], [0.95, 1, 1, 0.97]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx = Math.min(ECOSYSTEM_NODES.length - 1, Math.floor(latest * ECOSYSTEM_NODES.length));
    setActiveIndex((prev) => (prev === idx ? prev : idx));
  });

  const scrollToStage = (idx: number) => {
    const clamped = Math.max(0, Math.min(ECOSYSTEM_NODES.length - 1, idx));
    setActiveIndex(clamped);

    // Desktop sticky horizontal track scroll
    if (window.innerWidth >= 1024 && trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      const trackTop = window.scrollY + rect.top;
      const scrollable = Math.max(1, trackRef.current.offsetHeight - window.innerHeight);
      const targetY = trackTop + (clamped / (ECOSYSTEM_NODES.length - 1)) * scrollable;
      window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }

    // Mobile horizontal snap rail scroll
    if (mobileRailRef.current) {
      const child = mobileRailRef.current.children[clamped] as HTMLElement | undefined;
      child?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', inline: 'start', block: 'nearest' });
    }
  };

  return (
    <section id="ecosystem" className="relative">
      {/* DESKTOP: Non-Normal Sticky Horizontal Scroll-Driven Stage Filmstrip */}
      <div
        ref={trackRef}
        className="relative hidden lg:block"
        style={{ height: reducedMotion ? 'auto' : '270vh' }}
      >
        <motion.div
          style={reducedMotion ? undefined : { opacity: deckOpacity, scale: deckScale }}
          className={cn(
            'overflow-hidden',
            reducedMotion ? 'py-20' : 'sticky top-0 flex h-screen flex-col justify-center'
          )}
        >
          <div className="mx-auto w-full max-w-7xl px-8">
            <div className="flex items-end justify-between gap-6">
              <div>
                <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
                  <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" />
                  <span>Horizontal 4-Stage Rail • Scroll to Glide</span>
                </p>
                <h2 className="mt-3 font-display text-4xl font-bold tracking-tight text-text-main xl:text-5xl">
                  Proof Over Resumes.
                </h2>
                <p className="mt-2 text-base text-text-muted">
                  Four stages turn practical work into fair shortlists.
                </p>
              </div>

              {/* Interactive Stage Jump Controls */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  {ECOSYSTEM_NODES.map((n, idx) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => scrollToStage(idx)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 transition-colors',
                        activeIndex === idx
                          ? 'border-lime-600/70 bg-lime-500/15 font-bold text-text-main dark:border-[#C8FF2E]/70 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/20 bg-bg-card text-text-muted hover:text-text-main'
                      )}
                    >
                      0{idx + 1}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous workflow stage"
                    disabled={activeIndex === 0}
                    onClick={() => scrollToStage(activeIndex - 1)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-card text-text-main transition hover:border-[#C8FF2E]/60 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next workflow stage"
                    disabled={activeIndex === ECOSYSTEM_NODES.length - 1}
                    onClick={() => scrollToStage(activeIndex + 1)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-card text-text-main transition hover:border-[#C8FF2E]/60 disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Live Horizontal Scrub Track */}
            <div className="mt-6 h-[2px] w-full overflow-hidden rounded-full bg-line-subtle/15">
              <motion.div
                style={{ scaleX: reducedMotion ? 1 : progressScaleX, transformOrigin: '0% 50%' }}
                className="h-full w-full bg-lime-600 dark:bg-[#C8FF2E]"
              />
            </div>
          </div>

          {/* Horizontal Gliding Stage Plates */}
          <div className="mt-8 w-full pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
            <motion.div
              style={reducedMotion ? undefined : { x }}
              className="flex w-max gap-6 pr-24 will-change-transform"
            >
              {ECOSYSTEM_NODES.map((node, idx) => {
                const Icon = NODE_ICONS[node.id];
                const media = STAGE_MEDIA[node.id];
                const isActive = activeIndex === idx;

                return (
                  <article
                    key={node.id}
                    onClick={() => scrollToStage(idx)}
                    className={cn(
                      'group grid w-[440px] shrink-0 cursor-pointer overflow-hidden rounded-2xl border bg-bg-card/95 shadow-glass transition-colors duration-300 xl:w-[490px]',
                      isActive
                        ? 'border-lime-600/60 dark:border-[#C8FF2E]/55'
                        : 'border-line-subtle/18 hover:border-line-subtle/35'
                    )}
                  >
                    {/* Top Bespoke Editorial Studio Photography Frame (true 16:9 — zero cropping) */}
                    <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-line-subtle/15 bg-zinc-950">
                      <img
                        src={media.src}
                        alt={media.alt}
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                      <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8FF2E]">
                          {node.step} — {node.label}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-200">
                          {media.badge}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Structured Spec Plate */}
                    <div className="flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-inset text-lime-700 dark:text-[#C8FF2E]">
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
                  </article>
                );
              })}
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* MOBILE / TABLET: Native Smooth Horizontal Snap Swipe Carousel */}
      <div className="py-16 lg:hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
            <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" />
            <span>Swipe Horizontally • 4 Stages</span>
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-text-main">
            Proof Over Resumes.
          </h2>
          <p className="mt-2 text-sm text-text-muted">
            Four stages turn practical work into fair shortlists.
          </p>

          <div
            ref={mobileRailRef}
            className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4"
          >
            {ECOSYSTEM_NODES.map((node) => {
              const Icon = NODE_ICONS[node.id];
              const media = STAGE_MEDIA[node.id];
              return (
                <article
                  key={node.id}
                  className="w-[86vw] max-w-[400px] shrink-0 snap-start overflow-hidden rounded-2xl border border-line-subtle/20 bg-bg-card/95 shadow-glass"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-950">
                    <img
                      src={media.src}
                      alt={media.alt}
                      loading="lazy"
                      className="h-full w-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <span className="absolute bottom-3 left-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C8FF2E]">
                      {node.step} — {node.label}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                      <h3 className="font-display text-lg font-bold text-text-main">
                        {node.shortTitle}
                      </h3>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-text-soft">{node.summary}</p>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line-subtle/15 pt-3 font-mono text-[11px]">
                      {node.metrics.map((m) => (
                        <div key={m.label}>
                          <p className="text-[10px] uppercase text-text-muted">{m.label}</p>
                          <p className="font-semibold text-text-main">{m.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
