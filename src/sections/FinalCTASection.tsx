import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

export const FinalCTASection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();

  return (
    <section className="relative overflow-hidden pt-4 pb-16 sm:pt-6 sm:pb-20">
      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* High-Contrast Inverted Architectural Banner (distinct closing focal point) */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.4 }}
          className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 px-6 py-10 text-center text-white shadow-glass sm:px-12 sm:py-12 dark:border-line-subtle/20 dark:bg-zinc-900/95"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C8FF2E] to-transparent"
          />

          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C8FF2E]">
            Start Blind Evaluation
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Ready to Put <span className="text-[#C8FF2E]">Merit First?</span>
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Join as an applicant to showcase verified work, or launch a blind hiring campaign with
            rubric scoring and timed coding OAs.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <div className="cta-pill-glow w-full sm:w-auto">
              <MagneticButton
                variant="primary"
                size="lg"
                onClick={() => navigate('/register/applicant')}
                className="w-full !bg-[#C8FF2E] !text-[#090A0B] hover:!brightness-95 sm:w-auto"
              >
                <UserCheck className="h-4 w-4" />
                <span>Join as Applicant</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>

            <MagneticButton
              variant="secondary"
              size="lg"
              onClick={() => navigate('/register/company')}
              className="w-full !border-zinc-700 !bg-zinc-900 !text-white hover:!border-[#C8FF2E]/60 sm:w-auto"
            >
              <Building2 className="h-4 w-4 text-[#C8FF2E]" />
              <span>Register Company</span>
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
