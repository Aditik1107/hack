import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  Briefcase,
  CheckSquare,
  EyeOff,
  FileCode2,
  Lock,
  UserPlus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { HOW_IT_WORKS_STEPS } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const ICONS = [UserPlus, Briefcase, FileCode2, BrainCircuit, CheckSquare];

export const HowItWorks: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();

  return (
    <div className="relative overflow-hidden pt-28 pb-20 sm:pt-36">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-ambient-grid opacity-55" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Workflow"
          title="How MeritIQ Works."
          subtitle="Identity stays hidden until a shortlist is locked."
        />

        <div className="mt-16 space-y-6">
          {HOW_IT_WORKS_STEPS.map((item, idx) => {
            const Icon = ICONS[idx];
            return (
              <motion.div
                key={item.step}
                initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.05 }}
                className="glass-panel gradient-border-box rounded-3xl p-6 sm:p-8"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-bg-inset text-text-main ring-1 ring-line-subtle/15">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs font-bold text-lime-700 dark:text-[#C8FF2E]">
                        STEP {item.step}
                      </span>
                      <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-3 py-0.5 text-xs font-medium text-text-soft">
                        {item.tag}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-bold text-text-main">
                      {item.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-text-soft sm:text-base">
                      {item.description}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="glass-panel rounded-3xl p-6 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-bg-inset text-text-main ring-1 ring-line-subtle/15">
              <EyeOff className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-text-main">
              Blind Campaign IDs
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Each application receives an anonymous ID like{' '}
              <code className="font-mono text-lime-700 dark:text-[#C8FF2E]">MI-AP-1048</code>.
              Reviewers see skills and work—never names or colleges—during screening.
            </p>
          </div>

          <div className="glass-panel rounded-3xl p-6 sm:p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 ring-1 ring-lime-500/25 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/25">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-text-main">
              Human-Led Shortlist Reveal
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              AI supports evaluation and flags items for human review—never automatic rejection.
              Identities unlock only after the shortlist is locked.
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
          <MagneticButton
            variant="primary"
            size="lg"
            onClick={() => navigate('/register/applicant')}
          >
            <span>Join as Applicant</span>
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
          <MagneticButton
            variant="secondary"
            size="lg"
            onClick={() => navigate('/register/company')}
          >
            <span>Register Company</span>
          </MagneticButton>
        </div>
      </div>
    </div>
  );
};
