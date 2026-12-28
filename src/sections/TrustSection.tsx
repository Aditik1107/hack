import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, Lock, Scale, ShieldCheck, Unlock, UserCheck } from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TRUST_PRINCIPLES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

type ShieldStage = 'masked' | 'verified' | 'locked';

const STAGE_CONTROLS: Array<{
  id: ShieldStage;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'masked',
    label: '1. Masked',
    caption: 'Names and colleges stay sealed behind an anonymous ID.',
    icon: EyeOff,
  },
  {
    id: 'verified',
    label: '2. Verified',
    caption: 'Rubric tasks, 6-format quizzes, and OAs prove real skill.',
    icon: ShieldCheck,
  },
  {
    id: 'locked',
    label: '3. Revealed',
    caption: 'Identities unlock only after you lock your final shortlist.',
    icon: Unlock,
  },
];

const PRINCIPLE_ICONS = [Scale, EyeOff, Lock, UserCheck];

export const TrustSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [stage, setStage] = useState<ShieldStage>('masked');

  const currentStage = STAGE_CONTROLS.find((s) => s.id === stage) ?? STAGE_CONTROLS[0];
  const StageIcon = currentStage.icon;

  return (
    <section id="trust" className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Trust & Fairness"
          title="Blind Until Shortlisted."
          subtitle="We hide candidate names and colleges until you pick your final shortlist."
        />

        <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-12">
          {/* Left: Clean Interactive 3-Stage Privacy Switcher (no cluttered 3D canvas) */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-xl border border-line-subtle/20 bg-bg-card/95 p-5 shadow-glass">
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-line-subtle/15 bg-bg-secondary px-6 py-10 text-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStage.id}
                    initial={reducedMotion ? undefined : { opacity: 0, scale: 0.9, y: 8 }}
                    animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.92, y: -8 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col items-center"
                  >
                    <div
                      className={cn(
                        'flex h-16 w-16 items-center justify-center rounded-2xl border transition-colors',
                        stage === 'locked'
                          ? 'border-lime-600/60 bg-lime-500/15 text-lime-700 dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/25 bg-bg-card text-text-main'
                      )}
                    >
                      <StageIcon className="h-7 w-7" />
                    </div>
                    <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                      {currentStage.label}
                    </p>
                    <p className="mt-2 max-w-xs text-sm text-text-soft">{currentStage.caption}</p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div
                className="mt-4 grid grid-cols-3 gap-2"
                role="tablist"
                aria-label="Blind hiring privacy stages"
              >
                {STAGE_CONTROLS.map((item) => {
                  const isActive = stage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setStage(item.id)}
                      className={cn(
                        'cursor-pointer rounded-lg border px-2.5 py-2.5 text-xs font-medium transition-colors',
                        isActive
                          ? 'border-lime-600/75 bg-lime-500/15 font-semibold text-text-main dark:border-[#C8FF2E]/75 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                          : 'border-line-subtle/25 bg-bg-card text-text-soft hover:border-lime-600/50 hover:text-text-main dark:border-white/20 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:border-[#C8FF2E]/50 dark:hover:text-white'
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Crisp 2x2 Architectural Matrix */}
          <div className="overflow-hidden rounded-xl border border-line-subtle/20 bg-bg-card/85 lg:col-span-7">
            <div className="grid h-full sm:grid-cols-2">
              {TRUST_PRINCIPLES.map((item, idx) => {
                const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
                return (
                  <div
                    key={item.title}
                    className={cn(
                      'p-6 transition-colors hover:bg-bg-inset/60',
                      idx % 2 === 1 && 'sm:border-l sm:border-line-subtle/15',
                      idx >= 2 && 'border-t border-line-subtle/15',
                      idx === 1 && 'border-t border-line-subtle/15 sm:border-t-0'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-5 w-5 text-lime-700 dark:text-[#C8FF2E]" />
                      <span className="font-mono text-[11px] text-text-muted">0{idx + 1}</span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-text-main">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-text-muted sm:text-sm">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
