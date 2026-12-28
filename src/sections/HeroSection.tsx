import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { HeroStarfieldCanvas } from '@/components/ui/HeroStarfieldCanvas';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const EASE = [0.22, 1, 0.36, 1] as const;

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reducedMotion = useReducedMotionPreference();
  const heroRef = useRef<HTMLElement | null>(null);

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
      className="relative z-[1] flex min-h-screen min-h-[100dvh] w-full flex-col justify-center overflow-hidden bg-[#FAFAFC] text-[#090A0B] transition-colors duration-300 dark:bg-[#07080A] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Full-viewport monochrome eclipse & seated builder plate */}
      <motion.div
        aria-hidden="true"
        style={reducedMotion ? undefined : { y: plateY }}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <motion.img
          src="/assets/hero-eclipse-builder.jpg"
          alt=""
          loading="eager"
          decoding="async"
          animate={
            reducedMotion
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
              ? 'grayscale(1) contrast(1.06) brightness(0.98)'
              : 'invert(1) grayscale(1) contrast(1.04) brightness(1.06)',
          }}
        />

        {/* Living twinkling starfield drifting smoothly behind the seated developer */}
        <HeroStarfieldCanvas />

        {/* Soft left readability feather & tight edge-only bottom dissolve (no black band when taskbar hides) */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? [
                  'linear-gradient(to bottom, rgba(7,8,10,0.12) 0%, rgba(7,8,10,0) 76%, rgba(7,8,10,0.28) 89%, rgba(7,8,10,0.72) 96%, #07080A 100%)',
                  'linear-gradient(to right, #07080A 0%, rgba(7,8,10,0.88) 18%, rgba(7,8,10,0.48) 36%, rgba(7,8,10,0) 56%, rgba(7,8,10,0.2) 100%)',
                ].join(', ')
              : [
                  'linear-gradient(to bottom, rgba(250,250,252,0.12) 0%, rgba(250,250,252,0) 76%, rgba(250,250,252,0.34) 89%, rgba(250,250,252,0.76) 96%, #FAFAFC 100%)',
                  'linear-gradient(to right, #FAFAFC 0%, rgba(250,250,252,0.9) 18%, rgba(250,250,252,0.52) 36%, rgba(250,250,252,0) 56%, rgba(250,250,252,0.24) 100%)',
                ].join(', '),
          }}
        />
      </motion.div>

      {/* Left-aligned Editorial Hero Block */}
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
              <span className="text-lime-700 dark:text-[#C8FF2E]">skills,</span>
            </span>
            <span className="block text-[#525866] dark:text-[#d4d6dc]">
              not school names.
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
            className="mt-8 flex flex-wrap items-center gap-6 sm:gap-9"
          >
            <button
              type="button"
              onClick={() => navigate('/register/applicant')}
              className="inline-flex h-[50px] items-center justify-center whitespace-nowrap rounded-full bg-[#090A0B] px-8 text-[16px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-[#C8FF2E]/80 sm:text-[18px] dark:bg-white dark:text-[#050505]"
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
              className="whitespace-nowrap text-[16px] font-medium tracking-[0.01em] text-[#090A0B] transition-colors duration-200 hover:text-lime-700 sm:text-[18px] dark:text-white dark:hover:text-[#C8FF2E]"
            >
              Try Live Demo
            </button>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
};
