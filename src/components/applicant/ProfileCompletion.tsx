import React from 'react';
import { CheckCircle2, Circle, Target } from 'lucide-react';
import type { ProfileCompletionResult } from '@/utils/profileCompletion';
import { cn } from '@/utils/cn';

interface ProfileCompletionProps {
  result: ProfileCompletionResult;
  title?: string;
  onActionClick?: (sectionId: string) => void;
}

export const ProfileCompletion: React.FC<ProfileCompletionProps> = ({
  result,
  title = 'Complete Your MeritIQ Profile',
  onActionClick,
}) => {
  return (
    <div className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E]">
            <Target className="h-3.5 w-3.5" />
            <span>Profile Progress</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-text-main">{title}</h2>
          <p className="mt-1 text-xs text-text-muted">
            {result.completedCount} of {result.totalCount} core sections completed
          </p>
        </div>

        <div className="text-right">
          <span className="font-mono text-3xl font-extrabold text-gradient-merit">
            {result.percentage}%
          </span>
          <p className="text-[11px] text-text-muted">Profile Strength</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-line-subtle/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-zinc-700 via-lime-600 to-lime-500 transition-all duration-500 dark:from-zinc-300 dark:via-lime-400 dark:to-[#C8FF2E]"
          style={{ width: `${result.percentage}%` }}
        />
      </div>

      {/* Checklist */}
      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {result.sections.map((section) => (
          <button
            key={section.id}
            type="button"
            disabled={!onActionClick}
            onClick={() => onActionClick?.(section.id)}
            className={cn(
              'flex items-start gap-2.5 rounded-2xl border p-3 text-left transition',
              section.completed
                ? 'border-emerald-500/25 bg-emerald-500/5 text-text-main dark:border-[#A8FFCB]/25 dark:bg-[#A8FFCB]/5'
                : 'border-line-subtle/10 bg-bg-inset text-text-soft hover:border-lime-600/45 dark:hover:border-[#C8FF2E]/45',
              onActionClick ? 'cursor-pointer' : 'cursor-default'
            )}
          >
            {section.completed ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-[#A8FFCB]" />
            ) : (
              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold">{section.label}</span>
                <span className="font-mono text-[10px] text-text-muted">{section.weight}%</span>
              </div>
              {!section.completed && (
                <p className="mt-1 text-[11px] leading-snug text-text-muted">
                  {section.suggestion}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
