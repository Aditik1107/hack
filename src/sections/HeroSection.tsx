import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HalftoneHandsCanvas } from '@/components/ui/HalftoneHandsCanvas';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();
  const [ctaHovered, setCtaHovered] = useState(false);

  return (
    <section
      id="hero"
      className="relative flex min-h-[max(100vh,680px)] flex-col justify-start overflow-hidden pt-24 pb-16 sm:pt-28"
    >
      {/* Subtle monochrome architectural grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-ambient-grid opacity-35" />

      {/* Interactive Human (Left) & Robot (Right) Hands Canvas */}
      <HalftoneHandsCanvas ctaHovered={ctaHovered} />

      {/* Subtle radial vignette for edge polish */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_52%,rgb(var(--bg-primary-rgb)/0.45)_100%)]"
      />

      {/* Centered Editorial Copy Block */}
      <div className="relative z-10 mx-auto mt-[1vh] flex w-full max-w-3xl flex-col items-center px-4 text-center sm:mt-[2vh]">
        <motion.h1
          initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="font-display text-[clamp(40px,4.6vw,72px)] font-semibold leading-[1.04] tracking-[-0.035em] text-text-main"
        >
          <span className="block text-text-muted">Reconnecting</span>
          <span className="block">
            Human <span className="text-gradient-merit">Merit.</span>
          </span>
        </motion.h1>

        <motion.p
          initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 max-w-sm text-sm leading-relaxed text-text-muted sm:text-[15.5px]"
        >
          Blind hiring where real skills and practical work speak before names or colleges.
        </motion.p>

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
        >
          <div
            className="cta-pill-glow"
            onMouseEnter={() => setCtaHovered(true)}
            onMouseLeave={() => setCtaHovered(false)}
          >
            <button
              type="button"
              onClick={() => navigate('/register/applicant')}
              className="relative inline-flex items-center gap-2 rounded-full border border-line-subtle/20 bg-zinc-950 px-6 py-3 text-[13.5px] font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5 dark:bg-[#F3F4F6] dark:text-[#090A0B]"
            >
              <span>Explore Opportunities</span>
              <ArrowRight className="h-4 w-4 text-[#C8FF2E] dark:text-[#090A0B]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('/register/company')}
            onMouseEnter={() => setCtaHovered(true)}
            onMouseLeave={() => setCtaHovered(false)}
            className="glass-nav-bar inline-flex items-center gap-2 rounded-full px-5 py-3 text-[13.5px] font-medium text-text-main transition hover:-translate-y-0.5 hover:border-[#C8FF2E]/60"
          >
            <span>Hire Talent</span>
          </button>
        </motion.div>
      </div>
    </section>
  );
};
