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
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(200,255,46,0.08),rgba(229,231,235,0.05)_42%,transparent_72%)]"
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.45 }}
          className="glass-panel gradient-border-box rounded-3xl px-6 py-12 shadow-glass sm:px-12 sm:py-14"
        >
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-text-main sm:text-5xl">
            Ready to Put <span className="text-gradient-merit">Merit First?</span>
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-text-muted">
            Join as an applicant or launch a blind hiring campaign.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <div className="cta-pill-glow w-full sm:w-auto">
              <MagneticButton
                variant="primary"
                size="lg"
                onClick={() => navigate('/register/applicant')}
                className="w-full sm:w-auto"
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
              className="w-full sm:w-auto"
            >
              <Building2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Register Company</span>
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
