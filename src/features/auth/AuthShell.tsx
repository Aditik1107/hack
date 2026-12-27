import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { MeritIQLogo } from '@/components/ui/MeritIQLogo';
import { isSupabaseConfigured } from '@/lib/supabase';

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  badge,
  title,
  subtitle,
  maxWidthClass = 'max-w-3xl',
  children,
}) => {
  return (
    <section className="relative min-h-screen overflow-hidden pt-28 pb-20 sm:pt-32">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-ambient-grid opacity-55" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-20 left-1/2 h-[360px] w-[540px] -translate-x-1/2 rounded-full bg-zinc-400/10 blur-[130px] dark:bg-white/[0.04]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-1/4 h-[240px] w-[340px] rounded-full bg-[#C8FF2E]/[0.06] blur-[120px]"
      />

      <div className={`relative z-10 mx-auto px-4 sm:px-6 ${maxWidthClass}`}>
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <MeritIQLogo size="md" />
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line-subtle/15 bg-bg-card/85 px-3.5 py-1 text-xs font-medium text-text-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
            <span>{badge}</span>
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-text-muted sm:text-base">
            {subtitle}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 text-left"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="text-xs leading-relaxed text-amber-950 dark:text-amber-100/90">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Supabase Not Configured
              </p>
              <p className="mt-0.5 text-amber-900/80 dark:text-amber-100/80">
                Set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
                <code className="font-mono">.env.local</code> to enable live accounts.
              </p>
            </div>
          </div>
        )}

        <div className="mt-7 glass-panel gradient-border-box rounded-3xl p-6 shadow-glass sm:p-8">
          {children}
        </div>
      </div>
    </section>
  );
};
