import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  className,
}) => {
  const reducedMotion = useReducedMotionPreference();

  return (
    <motion.div
      initial={reducedMotion ? undefined : { opacity: 0, y: 20 }}
      whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'max-w-3xl',
        align === 'center' ? 'mx-auto text-center' : 'text-left',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]',
          align === 'center' ? 'justify-center' : 'justify-start'
        )}
      >
        <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
        <span>{eyebrow}</span>
        {align === 'center' && (
          <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
        )}
      </div>
      <h2 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-4 text-base leading-relaxed text-text-muted sm:text-lg">{subtitle}</p>
      )}
    </motion.div>
  );
};
