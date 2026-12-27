import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

interface FormProgressProps {
  steps: string[];
  currentStep: number;
  onStepClick?: (index: number) => void;
}

export const FormProgress: React.FC<FormProgressProps> = ({
  steps,
  currentStep,
  onStepClick,
}) => {
  const percent = Math.round(((currentStep + 1) / steps.length) * 100);

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">
          Step {currentStep + 1} of {steps.length} — {steps[currentStep]}
        </span>
        <span className="font-mono text-text-muted">{percent}%</span>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line-subtle/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-zinc-400 via-zinc-200 to-[#C8FF2E] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-4 hidden items-center justify-between gap-2 sm:flex">
        {steps.map((label, idx) => {
          const isCompleted = idx < currentStep;
          const isCurrent = idx === currentStep;
          const clickable = Boolean(onStepClick) && idx <= currentStep;

          return (
            <button
              key={label}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick?.(idx)}
              className={cn(
                'flex flex-1 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition',
                isCurrent
                  ? 'border-lime-600/50 bg-bg-card text-text-main dark:border-[#C8FF2E]/45'
                  : isCompleted
                    ? 'border-line-subtle/20 bg-bg-inset text-text-soft'
                    : 'border-line-subtle/10 bg-bg-inset text-text-muted opacity-70',
                clickable ? 'cursor-pointer hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50' : 'cursor-default'
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold',
                  isCurrent
                    ? 'bg-neutral-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#07080A]'
                    : isCompleted
                      ? 'bg-zinc-700 text-white dark:bg-zinc-200 dark:text-[#07080A]'
                      : 'bg-line-subtle/10 text-text-muted'
                )}
              >
                {isCompleted ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
