import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { EyeOff, Lock, Scale, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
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
    caption: 'Assignments and follow-ups prove real capability.',
    icon: Sparkles,
  },
  {
    id: 'locked',
    label: '3. Revealed',
    caption: 'Identities unlock only after the shortlist is locked.',
    icon: Lock,
  },
];

const PRINCIPLE_ICONS = [Scale, EyeOff, ShieldCheck, UserCheck];

export const TrustSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [stage, setStage] = useState<ShieldStage>('masked');

  const currentStage = STAGE_CONTROLS.find((s) => s.id === stage) ?? STAGE_CONTROLS[0];
  const StageIcon = currentStage.icon;

  return (
    <section id="trust" className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Trust & Fairness"
          title="Blind Until Shortlisted."
          subtitle="Identity stays sealed while humans stay in control."
        />

        <div className="mt-12 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass">
              <div className="flex flex-col items-center rounded-2xl border border-line-subtle/15 bg-bg-secondary px-6 py-10 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C8FF2E]/45 bg-bg-card shadow-glow-lime">
                  <StageIcon className="h-7 w-7 text-lime-700 dark:text-[#C8FF2E]" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  {currentStage.label}
                </p>
                <p className="mt-2 max-w-xs text-sm text-text-soft">{currentStage.caption}</p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {STAGE_CONTROLS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStage(item.id)}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-xs font-medium transition',
                      stage === item.id
                        ? 'border-[#C8FF2E]/60 bg-[#C8FF2E]/15 text-text-main'
                        : 'border-line-subtle/10 bg-bg-inset text-text-muted hover:text-text-main'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {TRUST_PRINCIPLES.map((item, idx) => {
              const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
              return (
                <motion.div
                  key={item.title}
                  initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
                  whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="glass-panel-hover rounded-2xl p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-main">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-text-main">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-muted sm:text-sm">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
