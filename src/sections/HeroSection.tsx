import React, { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { HeroStarfieldCanvas } from '@/components/ui/HeroStarfieldCanvas';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const EASE = [0.22, 1, 0.36, 1] as const;

interface HeroSectionProps {
  onOpenRoleModal: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenRoleModal }) => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reducedMotion = useReducedMotionPreference();
  const heroRef = useRef<HTMLElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [heroLoaded, setHeroLoaded] = useState(false);

  const webpSrc = isDark
    ? '/assets/hero-eclipse-builder.webp'
    : '/assets/hero-eclipse-builder-light.webp';
  const jpgSrc = isDark
    ? '/assets/hero-eclipse-builder.jpg'
    : '/assets/hero-eclipse-builder-light.jpg';

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setHeroLoaded(true);
    }
  }, [isDark]);

  // Smooth fade & gentle lift as the user scrolls down from Hero into Page 2
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -70]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.65, 1], [1, 0.55, 0]);
  const plateY = useTransform(scrollYProgress, [0, 1], [0, 48]);

  return (
    <section
      ref={heroRef}
      id="hero"
      className="relative z-[1] flex min-h-screen min-h-[100dvh] w-full flex-col justify-center overflow-hidden bg-[#F5F6F9] text-[#090A0B] transition-colors duration-300 dark:bg-[#07080A] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Full-viewport monochrome eclipse & seated builder plate — identical full-bleed layout in Dark & Light */}
      <motion.div
        aria-hidden="true"
        style={reducedMotion ? undefined : { y: plateY }}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Sleek eclipse orbital loader shown cleanly while hero artwork streams in */}
        <AnimatePresence>
          {!heroLoaded && (
            <motion.div
              key="hero-eclipse-loader"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              transition={{ duration: 0.65, ease: EASE }}
              className="absolute inset-0 flex items-center justify-center lg:justify-end lg:pr-[11vw]"
            >
              <div className="relative h-[54vmin] w-[54vmin] max-h-[520px] max-w-[520px]">
                <motion.div
                  animate={
                    reducedMotion
                      ? undefined
                      : { scale: [0.96, 1.04, 0.96], opacity: [0.35, 0.72, 0.35] }
                  }
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 rounded-full blur-2xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, transparent 54%, rgba(229,231,235,0.28) 67%, rgba(200,255,46,0.12) 73%, transparent 84%)'
                      : 'radial-gradient(circle, transparent 54%, rgba(100,110,126,0.22) 67%, rgba(101,163,13,0.12) 73%, transparent 84%)',
                  }}
                />
                <motion.div
                  animate={reducedMotion ? undefined : { rotate: 360 }}
                  transition={{ duration: 1.9, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-[14%] rounded-full"
                  style={{
                    background: isDark
                      ? 'conic-gradient(from 0deg, transparent 0deg, rgba(243,244,246,0.7) 70deg, rgba(200,255,46,0.85) 110deg, transparent 155deg)'
                      : 'conic-gradient(from 0deg, transparent 0deg, rgba(55,65,81,0.45) 70deg, rgba(101,163,13,0.75) 110deg, transparent 155deg)',
                    WebkitMaskImage:
                      'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                    maskImage:
                      'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                  }}
                />
                <div className="absolute inset-[14%] rounded-full border border-line-subtle/15" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fast WebP + progressive JPEG hero plate with smooth blur-to-sharp reveal */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 1.045 }}
          animate={
            heroLoaded
              ? { opacity: 1, scale: 1 }
              : reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 1.045 }
          }
          transition={{ duration: 0.75, ease: EASE }}
          className="absolute inset-0 h-full w-full will-change-transform"
        >
          <picture key={theme} className="block h-full w-full">
            <source srcSet={webpSrc} type="image/webp" />
            <motion.img
              ref={imgRef}
              src={jpgSrc}
              alt=""
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onLoad={() => setHeroLoaded(true)}
              onError={() => setHeroLoaded(true)}
              animate={
                reducedMotion || !heroLoaded
                  ? undefined
                  : {
                      scale: [1, 1.03, 1],
                    }
              }
              transition={{
                duration: 16,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute inset-0 h-full w-full object-cover object-[66%_center] lg:object-[72%_center] will-change-transform"
              style={{
                filter: isDark
                  ? heroLoaded
                    ? 'grayscale(1) contrast(1.06) brightness(0.98)'
                    : 'grayscale(1) blur(10px) brightness(0.85)'
                  : heroLoaded
                    ? 'contrast(1.03)'
                    : 'blur(10px)',
                transition: 'filter 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </picture>
        </motion.div>

        {/* Soft left readability feather & tight edge-only bottom dissolve */}
        <div
          className="absolute inset-0 z-[1]"
          style={{
            background: isDark
              ? [
                  'linear-gradient(to bottom, rgba(7,8,10,0.12) 0%, rgba(7,8,10,0) 76%, rgba(7,8,10,0.28) 89%, rgba(7,8,10,0.72) 96%, #07080A 100%)',
                  'linear-gradient(to right, #07080A 0%, rgba(7,8,10,0.88) 18%, rgba(7,8,10,0.48) 36%, rgba(7,8,10,0) 56%, rgba(7,8,10,0.2) 100%)',
                ].join(', ')
              : [
                  'linear-gradient(to bottom, rgba(245,246,249,0.08) 0%, rgba(245,246,249,0) 76%, rgba(245,246,249,0.34) 89%, rgba(245,246,249,0.78) 96%, #F5F6F9 100%)',
                  'linear-gradient(to right, #F5F6F9 0%, rgba(245,246,249,0.92) 18%, rgba(245,246,249,0.52) 36%, rgba(245,246,249,0) 56%, rgba(245,246,249,0.14) 100%)',
                ].join(', '),
          }}
        />

        {/* Living twinkling starfield drifting smoothly behind the seated developer (above gradient glaze so stars stay vivid) */}
        <HeroStarfieldCanvas />
      </motion.div>

      {/* Left-aligned Editorial Hero Block (exact same layout in Light & Dark Mode) */}
      <motion.div
        style={reducedMotion ? undefined : { y: copyY, opacity: copyOpacity }}
        className="relative z-[4] mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 pt-28 pb-16 sm:px-12 lg:justify-start lg:px-[5.2vw] lg:pt-[25vh]"
      >
        <div className="max-w-xl text-left">
          <motion.h1
            initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.05, ease: EASE }}
            className="text-[clamp(40px,4.8vw,72px)] font-normal leading-[1.12] tracking-[-0.015em] text-[#090A0B] dark:text-[#fafafa]"
          >
            <span className="block">
              Hire on verified{' '}
              <span className="text-[#4D7C0F] dark:text-[#C8FF2E]">skills,</span>
            </span>
            <span className="block text-[#525866] dark:text-[#d4d6dc]">
              not college names.
            </span>
          </motion.h1>

          <motion.p
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.14, ease: EASE }}
            className="mt-5 max-w-[460px] text-[clamp(16px,1.3vw,19.5px)] font-normal leading-[1.4] text-[#4b5260] dark:text-[#a7a6a6]"
          >
            Rubric tasks, 6-format verification quizzes, and proctored coding OAs—blind until shortlist lock.
          </motion.p>

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.22, ease: EASE }}
            className="mt-8 flex flex-wrap items-center gap-4 sm:gap-5"
          >
            <button
              type="button"
              onClick={onOpenRoleModal}
              className="glass-btn-primary inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full px-8 text-[16px] font-medium transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-[#C8FF2E]/85 sm:text-[17px]"
            >
              Get Started
            </button>

            <button
              type="button"
              onClick={() => {
                const target = document.getElementById('studio-3d');
                if (target) {
                  target.scrollIntoView({
                    behavior: reducedMotion ? 'auto' : 'smooth',
                    block: 'start',
                  });
                } else {
                  navigate('/register/company');
                }
              }}
              className="glass-btn-secondary inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full px-7 text-[16px] font-medium tracking-[0.01em] transition-all duration-200 hover:-translate-y-0.5 hover:text-[#4D7C0F] hover:ring-1 hover:ring-lime-600/50 sm:text-[17px] dark:hover:text-[#C8FF2E] dark:hover:ring-[#C8FF2E]/60"
            >
              Try Live Demo
            </button>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
};
