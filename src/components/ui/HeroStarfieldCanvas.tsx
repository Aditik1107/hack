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
  isAccent: boolean;
  hasFlare: boolean;
}

interface HeroStarfieldCanvasProps {
  /** Force luminous silver-white stars on a dark showcase plate */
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
      const count = Math.min(130, Math.max(72, Math.floor((width * height) / 11000)));
      for (let i = 0; i < count; i++) {
        const depth = 0.4 + Math.random() * 1.05;
        const r = (0.9 + Math.random() * 1.65) * depth;
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          vx: (0.11 + Math.random() * 0.2) * depth * (Math.random() > 0.22 ? 1 : -0.45),
          vy: (-0.08 - Math.random() * 0.16) * depth,
          baseAlpha: 0.42 + Math.random() * 0.54,
          twinkleSpeed: 0.8 + Math.random() * 2.1,
          phase: Math.random() * Math.PI * 2,
          depth,
          isAccent: Math.random() < 0.14,
          hasFlare: r > 1.75,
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
      pointerX = nx * 28;
      pointerY = ny * 20;
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const drawFourPointFlare = (x: number, y: number, arm: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - arm);
      ctx.quadraticCurveTo(x, y, x + arm, y);
      ctx.quadraticCurveTo(x, y, x, y + arm);
      ctx.quadraticCurveTo(x, y, x - arm, y);
      ctx.quadraticCurveTo(x, y, x, y - arm);
      ctx.closePath();
      ctx.fill();
    };

    const render = (now: number) => {
      const t = now * 0.001;
      smoothPtrX += (pointerX - smoothPtrX) * 0.05;
      smoothPtrY += (pointerY - smoothPtrY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // Soft exclusion center around the seated silhouette so stars drift strictly behind him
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
          if (s.x > width + 10) s.x = -10;
          if (s.x < -10) s.x = width + 10;
          if (s.y < -10) s.y = height + 10;
          if (s.y > height + 10) s.y = -10;
        }

        const drawX = s.x + smoothPtrX * s.depth;
        const drawY = s.y + smoothPtrY * s.depth;

        // Fade out cleanly over the seated figure's silhouette so stars stay strictly behind him
        const dx = (drawX - boyCenterX) / boyRadiusX;
        const dy = (drawY - boyCenterY) / boyRadiusY;
        const distSq = dx * dx + dy * dy;
        const silhouetteMask = distSq < 1 ? Math.max(0, (distSq - 0.48) / 0.52) : 1;
        if (silhouetteMask <= 0.02) continue;

        const twinkle = reducedMotion ? 1 : 0.48 + 0.52 * Math.sin(t * s.twinkleSpeed + s.phase);
        // Keep left headline readable while displaying crisp stars across the full eclipse sky
        const textFeather = isDark
          ? Math.min(1, Math.max(0.28, (drawX - width * 0.18) / (width * 0.22)))
          : Math.min(1, Math.max(0.18, (drawX - width * 0.22) / (width * 0.2)));
        const alpha = s.baseAlpha * twinkle * silhouetteMask * textFeather;
        if (alpha <= 0.03) continue;

        // Soft luminous halo
        if (s.r > 1.2) {
          const haloR = s.r * 4.2;
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, haloR);
          if (isDark) {
            if (s.isAccent) {
              grad.addColorStop(0, `rgba(200, 255, 46, ${alpha * 0.45})`);
              grad.addColorStop(1, 'rgba(200, 255, 46, 0)');
            } else {
              grad.addColorStop(0, `rgba(243, 245, 250, ${alpha * 0.62})`);
              grad.addColorStop(1, 'rgba(243, 245, 250, 0)');
            }
          } else if (s.isAccent) {
            grad.addColorStop(0, `rgba(101, 163, 13, ${alpha * 0.42})`);
            grad.addColorStop(1, 'rgba(101, 163, 13, 0)');
          } else {
            grad.addColorStop(0, `rgba(30, 36, 48, ${alpha * 0.34})`);
            grad.addColorStop(1, 'rgba(30, 36, 48, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4-point celestial sparkle on hero stars
        if (s.hasFlare) {
          const flareColor = isDark
            ? s.isAccent
              ? `rgba(200, 255, 46, ${alpha * 0.85})`
              : `rgba(255, 255, 255, ${alpha * 0.92})`
            : s.isAccent
              ? `rgba(77, 124, 15, ${alpha * 0.82})`
              : `rgba(18, 22, 30, ${alpha * 0.78})`;
          drawFourPointFlare(drawX, drawY, s.r * 3.1, flareColor);
        }

        // Crisp star core point
        ctx.fillStyle = isDark
          ? s.isAccent
            ? `rgba(200, 255, 46, ${Math.min(1, alpha * 1.05)})`
            : `rgba(255, 255, 255, ${Math.min(1, alpha * 1.1)})`
          : s.isAccent
            ? `rgba(77, 124, 15, ${Math.min(1, alpha * 0.95)})`
            : `rgba(18, 22, 30, ${Math.min(1, alpha * 0.88)})`;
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
          ? 'pointer-events-none absolute inset-0 z-[2] h-full w-full mix-blend-screen'
          : 'pointer-events-none absolute inset-0 z-[2] h-full w-full'
      }
    />
  );
};
