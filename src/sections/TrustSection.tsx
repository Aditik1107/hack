import React, { Suspense, lazy, useState } from 'react';
import { motion } from 'framer-motion';
import { EyeOff, Lock, Scale, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useTheme } from '@/context/ThemeContext';
import { TRUST_PRINCIPLES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

const BlindVault3D = lazy(() =>
  import('@/components/three/BlindVault3D').then((m) => ({ default: m.BlindVault3D }))
);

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
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [stage, setStage] = useState<ShieldStage>('masked');

  const currentStage = STAGE_CONTROLS.find((s) => s.id === stage) ?? STAGE_CONTROLS[0];

  return (
    <section id="trust" className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Trust & Fairness"
          title="Blind Until Shortlisted."
          subtitle="We hide candidate names and colleges until you pick your final shortlist."
        />

        <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-12">
          {/* Left: Interactive 3D Mechanical Privacy Vault Dial */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-xl border border-line-subtle/20 bg-bg-card/95 p-5 shadow-glass">
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-line-subtle/15 bg-bg-secondary px-4 pt-3 pb-6 text-center">
                <Suspense
                  fallback={
                    <div className="flex h-[220px] items-center justify-center font-mono text-xs text-text-muted">
                      Loading 3D Vault...
                    </div>
                  }
                >
                  <BlindVault3D stage={stage} isDark={isDark} />
                </Suspense>
                <p className="mt-1 font-mono text-xs font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  {currentStage.label}
                </p>
                <p className="mt-1.5 max-w-xs text-sm text-text-soft">{currentStage.caption}</p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2" role="tablist" aria-label="Blind hiring privacy stages">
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

          {/* Right: Architectural 2x2 Hairline Matrix (distinct from floating rounded cards) */}
          <div className="overflow-hidden rounded-xl border border-line-subtle/20 bg-bg-card/85 lg:col-span-7">
            <div className="grid h-full sm:grid-cols-2">
              {TRUST_PRINCIPLES.map((item, idx) => {
                const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
                return (
                  <motion.div
                    key={item.title}
                    initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
                    whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, delay: idx * 0.04 }}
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
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
