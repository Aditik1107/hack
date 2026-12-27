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

        <div className="mt-12 grid items-start gap-6 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
            {ECOSYSTEM_NODES.map((node) => {
              const Icon = NODE_ICONS[node.id];
              const isSelected = selectedNodeId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={cn(
                    'group flex flex-col items-start rounded-2xl border p-5 text-left transition-all duration-200',
                    isSelected
                      ? 'border-[#C8FF2E]/55 bg-bg-card shadow-glow-lime'
                      : 'border-line-subtle/12 bg-bg-card/60 hover:border-line-subtle/30'
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-xl border',
                        isSelected
                          ? 'border-[#C8FF2E]/45 bg-[#C8FF2E]/15 text-lime-700 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/15 bg-bg-inset text-text-soft'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[11px] text-text-muted">{node.step}</span>
                  </div>
                  <p className="mt-4 font-display text-base font-bold text-text-main">
                    {node.label}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">{node.shortTitle}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeNode.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass sm:p-8"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle/15 bg-bg-inset px-3 py-1 text-xs font-semibold text-text-main">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF2E]" />
                    {activeNode.label}
                  </span>
                  <span className="font-mono text-xs text-text-muted">{activeNode.step}</span>
                </div>

                <h3 className="mt-4 font-display text-2xl font-bold text-text-main">
                  {activeNode.shortTitle}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-text-soft sm:text-base">
                  {activeNode.summary}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  {activeNode.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl border border-line-subtle/10 bg-bg-inset px-4 py-3"
                    >
                      <p className="text-xs text-text-muted">{m.label}</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-lime-700 dark:text-[#C8FF2E]">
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
