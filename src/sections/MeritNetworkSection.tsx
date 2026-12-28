import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Cpu, Layers, ShieldCheck } from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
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

export const MeritNetworkSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [selectedNodeId, setSelectedNodeId] = useState<EcosystemNodeId>('skills');

  const activeNode = ECOSYSTEM_NODES.find((n) => n.id === selectedNodeId) ?? ECOSYSTEM_NODES[0];

  return (
    <section id="ecosystem" className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Core Workflow"
          title="Proof Over Resumes."
          subtitle="Four stages turn practical work into fair shortlists."
        />

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-12">
          {/* Left: Structured 4-Stage Index Ledger (varied from floating rounded cards) */}
          <div className="overflow-hidden rounded-xl border border-line-subtle/20 bg-bg-card/90 divide-y divide-line-subtle/15 lg:col-span-5">
            {ECOSYSTEM_NODES.map((node) => {
              const Icon = NODE_ICONS[node.id];
              const isSelected = selectedNodeId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={cn(
                    'group relative flex w-full items-center gap-4 px-5 py-4 text-left transition-colors duration-200',
                    isSelected
                      ? 'bg-lime-500/[0.08] dark:bg-[#C8FF2E]/[0.07]'
                      : 'hover:bg-bg-inset/80'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-y-0 left-0 w-[3px] transition-colors',
                      isSelected ? 'bg-lime-600 dark:bg-[#C8FF2E]' : 'bg-transparent'
                    )}
                  />
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors',
                      isSelected
                        ? 'border-lime-600/50 bg-lime-500/15 text-lime-700 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                        : 'border-line-subtle/20 bg-bg-inset text-text-soft group-hover:text-text-main'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-sm font-bold text-text-main sm:text-base">
                        {node.label}
                      </p>
                      <span
                        className={cn(
                          'shrink-0 font-mono text-[11px] font-medium',
                          isSelected ? 'text-lime-700 dark:text-[#C8FF2E]' : 'text-text-muted'
                        )}
                      >
                        {node.step}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-text-muted">{node.shortTitle}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Editorial Specification Sheet */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeNode.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex h-full flex-col justify-between rounded-xl border border-line-subtle/20 border-t-2 border-t-lime-600 bg-bg-card/95 p-6 shadow-glass sm:p-8 dark:border-t-[#C8FF2E]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 border-b border-line-subtle/15 pb-4">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-lime-700 dark:text-[#C8FF2E]">
                      {activeNode.step} — {activeNode.label}
                    </span>
                    <span className="font-mono text-[11px] text-text-muted">
                      Stage Spec
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-2xl font-bold text-text-main">
                    {activeNode.shortTitle}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-text-soft sm:text-base">
                    {activeNode.summary}
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-2 divide-x divide-line-subtle/15 border-t border-line-subtle/15 pt-5">
                  {activeNode.metrics.map((m, idx) => (
                    <div
                      key={m.label}
                      className={idx === 0 ? 'pr-4' : 'pl-5'}
                    >
                      <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                        {m.label}
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold text-text-main">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};
