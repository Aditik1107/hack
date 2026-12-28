import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const EASE = [0.22, 1, 0.36, 1] as const;

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reducedMotion = useReducedMotionPreference();

  return (
    <section
      id="hero"
      className="relative z-[1] flex min-h-[96dvh] w-full flex-col justify-center overflow-hidden bg-[#FAFAFC] text-[#090A0B] transition-colors duration-300 dark:bg-[#07080A] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Full-viewport monochrome eclipse & seated builder plate (strict Black/Silver/Grey theme) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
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

        {/* Subtle luminous silver halo pulse + seamless bottom/left dissolve into Section 2 */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? [
                  'linear-gradient(to bottom, rgba(7,8,10,0.16) 0%, rgba(7,8,10,0) 58%, rgba(7,8,10,0.34) 74%, rgba(7,8,10,0.74) 86%, rgba(7,8,10,0.95) 94%, #07080A 100%)',
                  'linear-gradient(to right, #07080A 0%, rgba(7,8,10,0.88) 18%, rgba(7,8,10,0.48) 36%, rgba(7,8,10,0) 56%, rgba(7,8,10,0.22) 100%)',
                ].join(', ')
              : [
                  'linear-gradient(to bottom, rgba(250,250,252,0.16) 0%, rgba(250,250,252,0) 58%, rgba(250,250,252,0.42) 75%, rgba(250,250,252,0.8) 87%, rgba(250,250,252,0.96) 94%, #FAFAFC 100%)',
                  'linear-gradient(to right, #FAFAFC 0%, rgba(250,250,252,0.9) 18%, rgba(250,250,252,0.52) 36%, rgba(250,250,252,0) 56%, rgba(250,250,252,0.24) 100%)',
                ].join(', '),
          }}
        />
      </div>

      {/* Left-aligned Editorial Hero Block */}
      <div className="relative z-[4] mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 pt-28 pb-16 sm:px-12 lg:justify-start lg:px-[5.2vw] lg:pt-[24vh]">
        <div className="max-w-2xl text-left">
          <motion.h1
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.06, ease: EASE }}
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
            transition={{ duration: 0.85, delay: 0.14, ease: EASE }}
            className="mt-6 max-w-[540px] text-[clamp(16px,1.38vw,20.5px)] font-normal leading-[1.35] text-[#4b5260] dark:text-[#a7a6a6]"
          >
            <span className="sm:block">
              A blind hiring platform built around 100-point rubrics,
            </span>{' '}
            <span className="sm:block">
              6-format verification quizzes, and proctored coding OAs.
            </span>
          </motion.p>

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.22, ease: EASE }}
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
              Explore 3D Studio
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
