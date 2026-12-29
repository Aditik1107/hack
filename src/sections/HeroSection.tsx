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

  const scrollToDemo = () => {
    const target = document.getElementById('studio-3d');
    if (target) {
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    } else {
      navigate('/register/company');
    }
  };

  return (
    <section
      ref={heroRef}
      id="hero"
      className="relative z-[1] flex min-h-screen min-h-[100dvh] w-full flex-col justify-center overflow-hidden bg-[#F5F6F9] text-[#090A0B] transition-colors duration-300 dark:bg-[#07080A] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* DARK MODE: Full-viewport monochrome eclipse & seated builder plate */}
      {isDark ? (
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
                      background:
                        'radial-gradient(circle, transparent 54%, rgba(229,231,235,0.28) 67%, rgba(200,255,46,0.12) 73%, transparent 84%)',
                    }}
                  />
                  <motion.div
                    animate={reducedMotion ? undefined : { rotate: 360 }}
                    transition={{ duration: 1.9, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-[14%] rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, transparent 0deg, rgba(243,244,246,0.7) 70deg, rgba(200,255,46,0.85) 110deg, transparent 155deg)',
                      WebkitMaskImage:
                        'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                      maskImage:
                        'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                    }}
                  />
                  <div className="absolute inset-[14%] rounded-full border border-white/15" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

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
            <picture className="block h-full w-full">
              <source srcSet="/assets/hero-eclipse-builder.webp" type="image/webp" />
              <motion.img
                ref={imgRef}
                src="/assets/hero-eclipse-builder.jpg"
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
                  filter: heroLoaded
                    ? 'grayscale(1) contrast(1.06) brightness(0.98)'
                    : 'grayscale(1) blur(10px) brightness(0.85)',
                  transition: 'filter 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </picture>
          </motion.div>

          {/* Living twinkling starfield drifting smoothly behind the seated developer */}
          <HeroStarfieldCanvas />

          {/* Soft left readability feather & tight edge-only bottom dissolve */}
          <div
            className="absolute inset-0"
            style={{
              background: [
                'linear-gradient(to bottom, rgba(7,8,10,0.12) 0%, rgba(7,8,10,0) 76%, rgba(7,8,10,0.28) 89%, rgba(7,8,10,0.72) 96%, #07080A 100%)',
                'linear-gradient(to right, #07080A 0%, rgba(7,8,10,0.88) 18%, rgba(7,8,10,0.48) 36%, rgba(7,8,10,0) 56%, rgba(7,8,10,0.2) 100%)',
              ].join(', '),
            }}
          />
        </motion.div>
      ) : (
        /* LIGHT MODE: Clean architectural alabaster canvas with subtle hairline grid & soft silver-lime light */
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="bg-ambient-grid absolute inset-0 opacity-85" />
          <div
            className="absolute inset-0"
            style={{
              background: [
                'radial-gradient(ellipse 60% 55% at 78% 45%, rgba(163,230,53,0.14) 0%, rgba(209,213,219,0.22) 45%, transparent 78%)',
                'linear-gradient(to bottom, rgba(255,255,255,0.6) 0%, rgba(245,246,249,0.15) 60%, #F5F6F9 100%)',
              ].join(', '),
            }}
          />
        </div>
      )}

      {/* Hero Foreground Layout */}
      <motion.div
        style={reducedMotion ? undefined : { y: copyY, opacity: copyOpacity }}
        className={
          isDark
            ? 'relative z-[4] mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 pt-28 pb-16 sm:px-12 lg:justify-start lg:px-[5.2vw] lg:pt-[25vh]'
            : 'relative z-[4] mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-6 pt-28 pb-14 sm:px-10 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-32 lg:pb-16'
        }
      >
        <div className={isDark ? 'max-w-xl text-left' : 'text-left lg:col-span-6'}>
          <motion.h1
            initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.05, ease: EASE }}
            className="text-[clamp(40px,4.8vw,72px)] font-normal leading-[1.12] tracking-[-0.015em] text-[#090A0B] dark:text-[#fafafa]"
          >
            <span className="block">
              Hire on verified{' '}
              <span className="relative inline-block font-medium text-[#4D7C0F] dark:font-normal dark:text-[#C8FF2E]">
                skills,
                {!isDark && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-1 left-0 h-[4px] rounded-full bg-[#C8FF2E]"
                  />
                )}
              </span>
            </span>
            <span className="block text-[#525866] dark:text-[#d4d6dc]">
              not college names.
            </span>
          </motion.h1>

          <motion.p
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.14, ease: EASE }}
            className="mt-5 max-w-[460px] text-[clamp(16px,1.3vw,19.5px)] font-normal leading-[1.45] text-[#4B5260] dark:text-[#a7a6a6]"
          >
            Rubric tasks, 6-format verification quizzes, and proctored coding OAs—blind until shortlist lock.
          </motion.p>

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.22, ease: EASE }}
            className="mt-8 flex flex-wrap items-center gap-5 sm:gap-8"
          >
            <button
              type="button"
              onClick={onOpenRoleModal}
              className="inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full bg-[#090A0B] px-8 text-[16px] font-medium text-white shadow-[0_14px_30px_-12px_rgba(9,10,11,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-[#C8FF2E] sm:text-[18px] dark:bg-white dark:text-[#050505] dark:shadow-none"
            >
              Get Started
            </button>

            <button
              type="button"
              onClick={scrollToDemo}
              className={
                isDark
                  ? 'whitespace-nowrap text-[16px] font-medium tracking-[0.01em] text-white transition-colors duration-200 hover:text-[#C8FF2E] sm:text-[18px]'
                  : 'inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full border border-zinc-900/15 bg-white/90 px-7 text-[16px] font-medium text-[#090A0B] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-lime-600/60 hover:text-[#4D7C0F] sm:text-[17px]'
              }
            >
              Try Live Demo
            </button>
          </motion.div>
        </div>

        {/* LIGHT MODE ONLY: Framed Obsidian Gallery Showcase (natural non-inverted eclipse + moving starfield) */}
        {!isDark && (
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.97 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.12, ease: EASE }}
            className="relative lg:col-span-6"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[26px] border border-zinc-900/15 bg-[#07080A] shadow-[0_32px_72px_-24px_rgba(15,17,21,0.34),0_2px_10px_-2px_rgba(15,17,21,0.12)] ring-1 ring-white/80">
              {/* Loader inside frame while artwork streams in */}
              <AnimatePresence>
                {!heroLoaded && (
                  <motion.div
                    key="light-hero-loader"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, scale: 1.05 }}
                    transition={{ duration: 0.55, ease: EASE }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <motion.div
                      animate={reducedMotion ? undefined : { rotate: 360 }}
                      transition={{ duration: 1.9, repeat: Infinity, ease: 'linear' }}
                      className="h-44 w-44 rounded-full"
                      style={{
                        background:
                          'conic-gradient(from 0deg, transparent 0deg, rgba(243,244,246,0.75) 70deg, rgba(200,255,46,0.9) 115deg, transparent 160deg)',
                        WebkitMaskImage:
                          'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                        maskImage:
                          'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1px))',
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Natural un-inverted eclipse + seated boy (no X-ray negative!) */}
              <picture className="block h-full w-full">
                <source srcSet="/assets/hero-eclipse-builder.webp" type="image/webp" />
                <motion.img
                  ref={imgRef}
                  src="/assets/hero-eclipse-builder.jpg"
                  alt="Developer working inside an eclipse light ring"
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
                  className="h-full w-full object-cover object-[66%_center] will-change-transform"
                  style={{
                    opacity: heroLoaded ? 1 : 0,
                    filter: heroLoaded
                      ? 'grayscale(1) contrast(1.06) brightness(1.02)'
                      : 'grayscale(1) blur(10px)',
                    transition: 'opacity 0.65s ease, filter 0.65s ease',
                  }}
                />
              </picture>

              {/* Moving silver-white starfield strictly behind the seated boy inside the dark gallery plate */}
              <HeroStarfieldCanvas forceDark maskCenterX={0.62} maskCenterY={0.62} />

              {/* Crisp subtle top specular sheen & lime corner tag */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-inset ring-white/10"
              />
              <div className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/75 px-3.5 py-1.5 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#C8FF2E] shadow-[0_0_8px_#C8FF2E]" />
                <span className="font-mono text-[11px] font-medium text-zinc-100">
                  Blind Evaluation Active
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>
    </section>
  );
};
