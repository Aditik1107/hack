import React from 'react';

interface DashboardHeaderProps {
  badge?: string;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  badge,
  title,
  subtitle,
  rightSlot,
}) => {
  return (
    <div className="flex flex-col justify-between gap-4 border-b border-line-subtle/10 pb-6 sm:flex-row sm:items-center">
      <div>
        {badge && (
          <span className="inline-flex items-center gap-2 rounded-full border border-lime-600/35 bg-lime-500/10 px-3 py-1 text-xs font-medium text-lime-800 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
            {badge}
          </span>
        )}
        <h1
          className={`${badge ? 'mt-3' : ''} font-display text-2xl font-bold tracking-tight text-text-main sm:text-3xl`}
        >
          {title}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-3">{rightSlot}</div>}
    </div>
  );
};
