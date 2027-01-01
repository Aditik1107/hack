import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  badge,
  action,
}) => {
  const reducedMotion = useReducedMotionPreference();

  return (
    <motion.div
      initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-panel gradient-border-box flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center shadow-glass"
    >
      {icon && (
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-500/12 text-lime-700 ring-1 ring-lime-600/30 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/30">
          {icon}
        </div>
      )}
      {badge && (
        <span
          className={`${icon ? 'mt-4' : ''} rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-700 dark:border-[#A8FFCB]/30 dark:bg-[#A8FFCB]/10 dark:text-[#A8FFCB]`}
        >
          {badge}
        </span>
      )}
      <h2 className="mt-3 font-display text-xl font-bold text-text-main">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
};
