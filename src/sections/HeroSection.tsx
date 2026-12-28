import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();

  return (
    <section
      id="hero"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-12 sm:px-6"
    >
      {/* Centered Editorial Copy Block floating cleanly over the background video */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center text-center">
        <p className="flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
          <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
          <span>Blind Technical Hiring Platform</span>
          <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
        </p>

        <motion.h1
          initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 font-display text-[clamp(38px,5.2vw,72px)] font-semibold leading-[1.05] tracking-[-0.035em] text-text-main"
        >
          Hire on <span className="text-gradient-merit">verified skills</span>,{' '}
          <span className="block text-text-muted">not school names.</span>
        </motion.h1>

        <motion.p
          initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 max-w-xl text-sm leading-relaxed text-text-soft sm:text-base"
        >
          Evaluate candidates through 100-point rubric assignments, 6-format verification quizzes,
          and ExamSecure timed coding OAs—with names and colleges hidden until shortlist lock.
        </motion.p>

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
        >
          <div className="cta-pill-glow">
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
            className="glass-nav-bar inline-flex items-center gap-2 rounded-full px-5 py-3 text-[13.5px] font-medium text-text-main transition hover:-translate-y-0.5 hover:border-[#C8FF2E]/60"
          >
            <span>Hire Talent</span>
          </button>
        </motion.div>
      </div>

      {/* Playful Bottom Cue into the Interactive 3D Studio */}
      <button
        type="button"
        onClick={() => {
          const el = document.getElementById('studio-3d');
          el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        }}
        className="group absolute bottom-7 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line-subtle/20 bg-bg-card/75 px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-text-soft backdrop-blur-md transition hover:border-lime-600/60 hover:text-text-main dark:hover:border-[#C8FF2E]/60"
      >
        <span>Try Interactive 3D Studio</span>
        <ArrowDown className="h-3.5 w-3.5 text-lime-700 transition-transform group-hover:translate-y-0.5 dark:text-[#C8FF2E]" />
      </button>
    </section>
  );
};
