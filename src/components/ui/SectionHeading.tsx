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
          'inline-flex items-center gap-2 rounded-full border border-line-subtle/15 bg-bg-card/80 px-3.5 py-1 text-xs font-medium tracking-wide text-text-soft',
          align === 'center' ? 'mx-auto' : ''
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF2E] shadow-[0_0_8px_#C8FF2E]" />
        <span>{eyebrow}</span>
      </div>
      <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-4 text-base leading-relaxed text-text-muted sm:text-lg">{subtitle}</p>
      )}
    </motion.div>
  );
};
