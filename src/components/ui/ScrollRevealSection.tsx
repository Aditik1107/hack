import React, { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface ScrollRevealSectionProps {
  children: React.ReactNode;
  className?: string;
  /** Subtle 3D perspective unfold on enter (ideal for app showcase frames) */
  appReveal?: boolean;
}

/**
 * Continuous scroll-driven appear & fade wrapper:
 * smoothly rises/unfolds into view as you enter, stays crisp through the viewport,
 * and softly fades/recedes as you scroll past — reversible in both directions.
 */
export const ScrollRevealSection: React.FC<ScrollRevealSectionProps> = ({
  children,
  className,
  appReveal = false,
}) => {
  const reducedMotion = useReducedMotionPreference();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start 96%', 'end 6%'],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.45,
  });

  // Smooth appear [0 -> 0.2], full clarity plateau [0.2 -> 0.82], smooth fade out [0.82 -> 1]
  const opacity = useTransform(smooth, [0, 0.18, 0.84, 1], [0.08, 1, 1, 0.14]);
  const y = useTransform(smooth, [0, 0.2, 0.84, 1], [54, 0, 0, -34]);
  const scale = useTransform(
    smooth,
    [0, 0.2, 0.84, 1],
    appReveal ? [0.92, 1, 1, 0.97] : [0.96, 1, 1, 0.98]
  );
  const rotateX = useTransform(smooth, [0, 0.22, 0.85, 1], appReveal ? [9, 0, 0, -3] : [0, 0, 0, 0]);

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={wrapperRef}
      className={className}
      style={appReveal ? { perspective: '1400px' } : undefined}
    >
      <motion.div
        style={{
          opacity,
          y,
          scale,
          rotateX: appReveal ? rotateX : undefined,
          transformOrigin: '50% 15%',
        }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};
