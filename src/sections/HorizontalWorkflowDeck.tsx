import React, { useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Award, Cpu, Layers, ShieldCheck } from 'lucide-react';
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

export const HorizontalWorkflowDeck: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ['start 75%', 'end 55%'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.4,
  });
  const lineScaleY = useTransform(smoothProgress, [0, 1], [0.04, 1]);

  return (
    <section id="ecosystem" className="relative py-16 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Centered Compact Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
            <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" aria-hidden="true" />
            <span>4-Stage Pipeline</span>
            <span className="h-px w-6 bg-lime-600/60 dark:bg-[#C8FF2E]/60" aria-hidden="true" />
          </p>
          <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
            Proof Over Resumes.
          </h2>
          <p className="mt-2 text-sm text-text-muted sm:text-base">
            Four stages turn practical work into fair shortlists.
          </p>
        </div>

        {/* Compact Alternating Vertical Timeline (Left / Right on desktop, clean left rail on mobile) */}
        <div ref={timelineRef} className="relative mt-12">
          {/* Center vertical track (desktop) / left track (mobile) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 bottom-3 left-4 w-px bg-line-subtle/20 md:left-1/2 md:-translate-x-1/2"
          >
            <motion.div
              style={{
                scaleY: reducedMotion ? 1 : lineScaleY,
                transformOrigin: '50% 0%',
              }}
              className="h-full w-full bg-gradient-to-b from-lime-600 via-lime-600/80 to-lime-600/20 dark:from-[#C8FF2E] dark:via-[#C8FF2E]/80 dark:to-[#C8FF2E]/25"
            />
          </div>

          <div className="space-y-5 md:space-y-4">
            {ECOSYSTEM_NODES.map((node, idx) => {
              const Icon = NODE_ICONS[node.id];
              const isLeft = idx % 2 === 0;
              const isActive = activeIndex === idx;

              return (
                <div
                  key={node.id}
                  className="relative grid grid-cols-1 items-center pl-11 md:grid-cols-[1fr_56px_1fr] md:pl-0"
                >
                  {/* Spine Node Dot */}
                  <button
                    type="button"
                    aria-label={`Highlight ${node.step}: ${node.label}`}
                    onClick={() => setActiveIndex(idx)}
                    className={cn(
                      'absolute top-1/2 left-4 z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-bold transition-all duration-300 md:static md:order-2 md:mx-auto md:translate-x-0 md:translate-y-0',
                      isActive
                        ? 'border-lime-600 bg-lime-600 text-white shadow-[0_0_16px_rgba(101,163,13,0.45)] dark:border-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] dark:shadow-[0_0_18px_rgba(200,255,46,0.45)]'
                        : 'border-line-subtle/30 bg-bg-card text-text-muted hover:border-lime-600/60 hover:text-text-main dark:hover:border-[#C8FF2E]/60'
                    )}
                  >
                    0{idx + 1}
                  </button>

                  {/* Left Column Slot (Steps 1 & 3 on desktop) */}
                  <div className={cn('md:order-1', !isLeft && 'hidden md:block')}>
                    {isLeft && (
                      <motion.article
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => setActiveIndex(idx)}
                        initial={reducedMotion ? undefined : { opacity: 0, x: -24 }}
                        whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
                        viewport={{ once: false, amount: 0.35 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                          'cursor-pointer rounded-xl border bg-bg-card/95 p-4 shadow-glass transition-all duration-300 sm:p-5 md:mr-3 md:text-right',
                          isActive
                            ? 'border-lime-600/65 dark:border-[#C8FF2E]/60'
                            : 'border-line-subtle/18 hover:border-line-subtle/35'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 md:flex-row-reverse">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime-700 dark:text-[#C8FF2E]">
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {node.step} • {node.label}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-text-muted">
                            {node.metrics[0]?.value}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-text-main sm:text-lg">
                          {node.shortTitle}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-text-soft sm:text-sm">
                          {node.summary}
                        </p>
                      </motion.article>
                    )}
                  </div>

                  {/* Right Column Slot (Steps 2 & 4 on desktop; also renders on mobile when !isLeft) */}
                  <div className={cn('md:order-3', isLeft && 'hidden md:block')}>
                    {!isLeft && (
                      <motion.article
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => setActiveIndex(idx)}
                        initial={reducedMotion ? undefined : { opacity: 0, x: 24 }}
                        whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
                        viewport={{ once: false, amount: 0.35 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                          'cursor-pointer rounded-xl border bg-bg-card/95 p-4 shadow-glass transition-all duration-300 sm:p-5 md:ml-3 md:text-left',
                          isActive
                            ? 'border-lime-600/65 dark:border-[#C8FF2E]/60'
                            : 'border-line-subtle/18 hover:border-line-subtle/35'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime-700 dark:text-[#C8FF2E]">
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {node.step} • {node.label}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-text-muted">
                            {node.metrics[0]?.value}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-text-main sm:text-lg">
                          {node.shortTitle}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-text-soft sm:text-sm">
                          {node.summary}
                        </p>
                      </motion.article>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
