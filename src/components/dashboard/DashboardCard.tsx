import React from 'react';
import { cn } from '@/utils/cn';

interface DashboardCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'purple' | 'cyan' | 'mint' | 'amber';
  className?: string;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'cyan',
  className,
}) => {
  const accentRing =
    accent === 'purple'
      ? 'bg-[#7C5CFF]/15 text-[#7C5CFF] ring-[#7C5CFF]/30'
      : accent === 'mint'
        ? 'bg-emerald-500/15 text-emerald-600 dark:bg-[#A8FFCB]/15 dark:text-[#A8FFCB] ring-emerald-500/30'
        : accent === 'amber'
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-amber-500/30'
          : 'bg-[#00D4FF]/15 text-sky-600 dark:text-[#00D4FF] ring-[#00D4FF]/30';

  return (
    <div className={cn('glass-panel-hover rounded-2xl p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-text-muted">{title}</p>
          <p className="mt-2 font-display text-2xl font-bold text-text-main">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
        </div>
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1',
            accentRing
          )}
        >
          {icon}
        </div>
      </div>
    </div>
  );
};
