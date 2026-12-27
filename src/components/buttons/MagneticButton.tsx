import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'lg';
  children: React.ReactNode;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const reducedMotion = useReducedMotionPreference();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!reducedMotion && ref.current && window.matchMedia?.('(pointer: fine)').matches) {
      const rect = ref.current.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      setOffset({
        x: Math.max(-8, Math.min(8, dx)),
        y: Math.max(-6, Math.min(6, dy)),
      });
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOffset({ x: 0, y: 0 });
    onMouseLeave?.(e);
  };

  const variantClasses =
    variant === 'primary'
      ? 'bg-zinc-950 text-white border border-zinc-700/80 dark:bg-[#F3F4F6] dark:text-[#090A0B] dark:border-white/70 hover:border-[#C8FF2E] hover:shadow-glow-lime'
      : variant === 'secondary'
        ? 'glass-panel text-text-main border-line-subtle/20 hover:border-[#C8FF2E]/60 hover:bg-bg-card'
        : 'text-text-muted hover:text-text-main hover:bg-line-subtle/5';

  const sizeClasses =
    size === 'lg' ? 'px-6 py-3 text-sm rounded-full' : 'px-4 py-2 text-sm rounded-full';

  return (
    <motion.button
      ref={ref}
      animate={reducedMotion ? undefined : { x: offset.x, y: offset.y }}
      whileHover={reducedMotion ? undefined : { scale: 1.02 }}
      whileTap={reducedMotion ? undefined : { scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] disabled:pointer-events-none disabled:opacity-55',
        variantClasses,
        sizeClasses,
        className
      )}
      {...(props as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};
