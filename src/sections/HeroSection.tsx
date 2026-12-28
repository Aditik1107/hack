import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260808_112712_da9d53df-6d27-4b12-bdf6-aa9dc2622bdf.mp4';

const EASE = [0.22, 1, 0.36, 1] as const;

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const reducedMotion = useReducedMotionPreference();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    if (reducedMotion) {
      v.pause();
      return;
    }
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Ignore autoplay deferrals
      });
    }
  }, [reducedMotion]);

  return (
    <section
      id="hero"
      className="relative z-[1] flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#FAFAFC] text-[#090A0B] transition-colors duration-300 dark:bg-[#050505] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Full-viewport video plate strictly color-graded to existing monochrome theme */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover object-[45%_center] lg:left-1/2 lg:top-0 lg:h-full lg:w-[max(100%,141vh)] lg:-translate-x-1/2 lg:object-center"
          style={{
            filter: isDark
              ? 'grayscale(1) contrast(1.06) brightness(0.95)'
              : 'invert(1) grayscale(1) contrast(1.04) brightness(1.08)',
          }}
        >
          <source src={HERO_VIDEO_URL} type="video/mp4" />
          <source src="/assets/theme-bg.mp4" type="video/mp4" />
        </video>

        {/* Soft bottom & side edge feathering matching the template stage plate */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? [
                  'linear-gradient(to bottom, rgba(5,5,5,0) 76%, rgba(5,5,5,0.28) 80%, rgba(5,5,5,0.58) 83.5%, rgba(5,5,5,0.84) 87.5%, rgba(5,5,5,0.94) 93%, #050505 100%)',
                  'linear-gradient(to right, rgba(5,5,5,0.72) 0%, rgba(5,5,5,0.34) 36%, rgba(5,5,5,0.06) 66%, rgba(5,5,5,0.35) 100%)',
                ].join(', ')
              : [
                  'linear-gradient(to bottom, rgba(250,250,252,0) 76%, rgba(250,250,252,0.35) 81%, rgba(250,250,252,0.72) 86%, rgba(250,250,252,0.92) 93%, #FAFAFC 100%)',
                  'linear-gradient(to right, rgba(250,250,252,0.82) 0%, rgba(250,250,252,0.46) 36%, rgba(250,250,252,0.08) 66%, rgba(250,250,252,0.38) 100%)',
                ].join(', '),
          }}
        />
      </div>

      {/* Left-aligned Editorial Hero Block (positioned cleanly below the existing floating Navbar) */}
      <div className="relative z-[4] mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 pt-28 pb-10 sm:px-12 lg:justify-start lg:px-[5.2vw] lg:pt-[22vh]">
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

      {/* Bottom 4-Mark Monochrome Strip matching the template's bottom anchor */}
      <motion.div
        initial={reducedMotion ? undefined : { opacity: 0 }}
        animate={reducedMotion ? undefined : { opacity: 1 }}
        transition={{ duration: 1.0, delay: 0.34, ease: 'easeOut' }}
        className="relative z-[4] mx-auto w-full max-w-[780px] px-6 pt-4 pb-8 sm:px-10 sm:pb-9"
      >
        <div className="grid grid-cols-2 gap-x-8 gap-y-5 text-[#606774] sm:flex sm:items-center sm:justify-between dark:text-[#8b8a8a]">
          {/* Mark 1: Blind ID */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M3 2h22a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm14.5 5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"
              />
            </svg>
            <span className="font-display text-[15px] font-bold tracking-[-0.01em] sm:text-[16.5px]">
              Blind ID
            </span>
          </div>

          {/* Mark 2: 100-pt Rubrics */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 28" className="h-6 w-5 shrink-0" fill="currentColor" aria-hidden="true">
              <path d="M0 2a2 2 0 0 1 2-2h3v28H2a2 2 0 0 1-2-2z" />
              <path d="M9 0a14 14 0 0 1 0 28V0z" opacity="0.9" />
              <circle cx="9" cy="14" r="5" fill={isDark ? '#050505' : '#FAFAFC'} />
            </svg>
            <span className="font-display text-[15px] font-bold tracking-[-0.01em] sm:text-[16.5px]">
              100-pt Rubrics
            </span>
          </div>

          {/* Mark 3: 6-Format Quiz */}
          <div className="flex items-center gap-2.5">
            <svg
              viewBox="0 0 28 28"
              className="h-6 w-6 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="14" cy="14" r="11.5" />
              <path d="M7.5 20.5 20.5 7.5" />
              <path d="M6 15 15 6" />
            </svg>
            <span className="font-display text-[15px] font-bold tracking-[-0.01em] sm:text-[16.5px]">
              6-Format Quiz
            </span>
          </div>

          {/* Mark 4: ExamSecure OA */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 28 26" className="h-5 w-6 shrink-0" fill="currentColor" aria-hidden="true">
              <path d="M3 9c0-5 5-8 11-8s11 3 11 8c-3 1.5-5 1.5-8 0-3 1.5-5 1.5-8 0-3 1.5-5 1.5-6 0z" />
              <path
                d="M2 15c4 2 7 2 12 0s8-2 12 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M2 21.5c4 2 7 2 12 0s8-2 12 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-[15px] font-bold tracking-[-0.01em] sm:text-[16.5px]">
              ExamSecure OA
            </span>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
