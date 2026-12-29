import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface Star {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
  depth: number;
}

interface HeroStarfieldCanvasProps {
  /** Force luminous silver-white stars on a dark showcase plate (used inside Light Mode framed hero) */
  forceDark?: boolean;
  /** Override exclusion silhouette center X ratio (0..1) */
  maskCenterX?: number;
  /** Override exclusion silhouette center Y ratio (0..1) */
  maskCenterY?: number;
}

export const HeroStarfieldCanvas: React.FC<HeroStarfieldCanvasProps> = ({
  forceDark = false,
  maskCenterX,
  maskCenterY,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const isDark = forceDark || theme === 'dark';
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;

    const stars: Star[] = [];

    const seedStars = () => {
      stars.length = 0;
      const count = Math.min(95, Math.max(48, Math.floor((width * height) / 14500)));
      for (let i = 0; i < count; i++) {
        const depth = 0.35 + Math.random() * 0.95;
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: (0.65 + Math.random() * 1.45) * depth,
          vx: (0.08 + Math.random() * 0.16) * depth * (Math.random() > 0.25 ? 1 : -0.5),
          vy: (-0.06 - Math.random() * 0.14) * depth,
          baseAlpha: 0.25 + Math.random() * 0.65,
          twinkleSpeed: 0.6 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          depth,
        });
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars();
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      pointerX = nx * 24;
      pointerY = ny * 18;
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const render = (now: number) => {
      const t = now * 0.001;
      smoothPtrX += (pointerX - smoothPtrX) * 0.05;
      smoothPtrY += (pointerY - smoothPtrY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // Soft exclusion center around the seated silhouette
      const boyCenterX =
        maskCenterX !== undefined
          ? width * maskCenterX
          : width >= 1024
            ? width * 0.675
            : width * 0.63;
      const boyCenterY = maskCenterY !== undefined ? height * maskCenterY : height * 0.62;
      const boyRadiusX = width >= 1024 ? width * 0.085 : width * 0.14;
      const boyRadiusY = height * 0.2;

      for (const s of stars) {
        if (!reducedMotion) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.x > width + 8) s.x = -8;
          if (s.x < -8) s.x = width + 8;
          if (s.y < -8) s.y = height + 8;
          if (s.y > height + 8) s.y = -8;
        }

        const drawX = s.x + smoothPtrX * s.depth;
        const drawY = s.y + smoothPtrY * s.depth;

        // Fade out softly over the seated figure's silhouette so stars stay strictly behind him
        const dx = (drawX - boyCenterX) / boyRadiusX;
        const dy = (drawY - boyCenterY) / boyRadiusY;
        const distSq = dx * dx + dy * dy;
        const silhouetteMask = distSq < 1 ? Math.max(0, (distSq - 0.45) / 0.55) : 1;
        if (silhouetteMask <= 0.02) continue;

        const twinkle = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.phase);
        const lightFade = isDark ? 1 : Math.min(1, Math.max(0, (drawX - width * 0.34) / (width * 0.16)));
        const alpha = s.baseAlpha * twinkle * silhouetteMask * lightFade;
        if (alpha <= 0.02) continue;

        // Subtle star glow halo (crisp silver-white in dark mode, delicate slate-silver in light mode)
        if (s.r > 1.25) {
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, s.r * 3.8);
          if (isDark) {
            grad.addColorStop(0, `rgba(243, 244, 246, ${alpha * 0.55})`);
            grad.addColorStop(1, 'rgba(243, 244, 246, 0)');
          } else {
            grad.addColorStop(0, `rgba(100, 110, 128, ${alpha * 0.28})`);
            grad.addColorStop(1, 'rgba(100, 110, 128, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, s.r * 3.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp core star point
        ctx.fillStyle = isDark
          ? `rgba(245, 247, 250, ${alpha})`
          : `rgba(71, 80, 96, ${alpha * 0.42})`;
        ctx.beginPath();
        ctx.arc(drawX, drawY, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [isDark, reducedMotion, maskCenterX, maskCenterY]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        isDark
          ? 'pointer-events-none absolute inset-0 h-full w-full mix-blend-screen'
          : 'pointer-events-none absolute inset-0 h-full w-full opacity-75'
      }
    />
  );
};
