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
      className="relative z-[1] flex min-h-[96dvh] w-full flex-col justify-center overflow-hidden bg-[#FAFAFC] text-[#090A0B] transition-colors duration-300 dark:bg-[#07080A] dark:text-[#fafafa]"
      style={{ fontFamily: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Full-viewport video plate shifted slightly right so the doorway frames beside the hero text */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute left-0 top-0 h-full w-full object-cover object-[34%_center] lg:left-[8%] lg:w-[116%] lg:max-w-none lg:object-center"
          style={{
            filter: isDark
              ? 'grayscale(1) contrast(1.06) brightness(0.95)'
              : 'invert(1) grayscale(1) contrast(1.04) brightness(1.08)',
          }}
        >
          <source src={HERO_VIDEO_URL} type="video/mp4" />
          <source src="/assets/theme-bg.mp4" type="video/mp4" />
        </video>

        {/* Smooth seamless edge feathering melting into the exact next-section tone */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? [
                  'linear-gradient(to bottom, rgba(7,8,10,0.08) 0%, rgba(7,8,10,0) 62%, rgba(7,8,10,0.35) 75%, rgba(7,8,10,0.72) 86%, rgba(7,8,10,0.94) 94%, #07080A 100%)',
                  'linear-gradient(to right, #07080A 0%, rgba(7,8,10,0.94) 11%, rgba(7,8,10,0.68) 28%, rgba(7,8,10,0.22) 48%, rgba(7,8,10,0) 65%, rgba(7,8,10,0.35) 100%)',
                ].join(', ')
              : [
                  'linear-gradient(to bottom, rgba(250,250,252,0.08) 0%, rgba(250,250,252,0) 62%, rgba(250,250,252,0.42) 76%, rgba(250,250,252,0.78) 87%, rgba(250,250,252,0.96) 94%, #FAFAFC 100%)',
                  'linear-gradient(to right, #FAFAFC 0%, rgba(250,250,252,0.95) 12%, rgba(250,250,252,0.72) 30%, rgba(250,250,252,0.24) 48%, rgba(250,250,252,0) 65%, rgba(250,250,252,0.38) 100%)',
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
