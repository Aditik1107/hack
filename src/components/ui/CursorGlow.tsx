import React, { useEffect, useState } from 'react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

/**
 * Subtle ambient desktop cursor glow. Disabled automatically on touch devices or reduced motion.
 */
export const CursorGlow: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || !window.matchMedia) {
      setEnabled(false);
      return;
    }

    const finePointer = window.matchMedia('(pointer: fine)').matches;
    setEnabled(finePointer);

    if (!finePointer) return;

    let rafId = 0;
    const handleMove = (event: MouseEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setPos({ x: event.clientX, y: event.clientY });
      });
    };

    const handleLeave = () => setPos(null);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [reducedMotion]);

  if (!enabled || !pos) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <div
        className="absolute h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 transition-opacity duration-300"
        style={{
          left: pos.x,
          top: pos.y,
          background:
            'radial-gradient(circle, rgba(229,231,235,0.12) 0%, rgba(200,255,46,0.055) 38%, transparent 72%)',
        }}
      />
    </div>
  );
};
