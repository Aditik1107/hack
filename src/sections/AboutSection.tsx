import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Cpu, HeartHandshake, Scale, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ABOUT_PRINCIPLES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const PRINCIPLE_ICONS = [Scale, Target, Cpu, HeartHandshake];

export const AboutSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();

  return (
    <section
      id="about"
      className="relative bg-bg-secondary/45 pt-16 pb-10 backdrop-blur-[2px] sm:pt-20 sm:pb-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="About"
          title="Rethinking Talent Discovery."
          subtitle="Evaluating real engineering and analytical output before credentials enter the room."
        />

        {/* Editorial Top-Rule Two-Column Split (breaks away from repetitive rounded cards) */}
        <div className="mt-12 grid gap-10 md:grid-cols-2">
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4 }}
            className="border-t-2 border-lime-600 pt-5 dark:border-[#C8FF2E]"
          >
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-lime-700 dark:text-[#C8FF2E]">
              <Target className="h-4 w-4" />
              <span>Mission</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-text-main">
              Replace Pedigree Filters With Verifiable Work
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Every candidate proves ability through 100-point rubric tasks, 6-format verification
              quizzes, and timed coding challenges before a recruiter sees a name or college.
            </p>
          </motion.div>

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="border-t-2 border-line-subtle/40 pt-5"
          >
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">
              <Compass className="h-4 w-4" />
              <span>Vision</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-text-main">
              Transparent Assessment &amp; Human Shortlist Control
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Give hiring teams structured skill signals, hidden-test code validation, and
              tamper-evident proctoring logs so human reviewers shortlist on evidence.
            </p>
          </motion.div>
        </div>

        {/* Minimalist 4-Column Numbered Strip (distinct editorial rhythm) */}
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ABOUT_PRINCIPLES.map((principle, idx) => {
            const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
            return (
              <div
                key={principle.title}
                className="border-t border-line-subtle/20 pt-5"
              >
                <div className="flex items-center justify-between text-text-muted">
                  <Icon className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                  <span className="font-mono text-[11px]">0{idx + 1}</span>
                </div>
                <h4 className="mt-3 font-display text-base font-bold text-text-main">
                  {principle.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-text-muted sm:text-sm">
                  {principle.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            to="/about"
            className="inline-flex items-center gap-2 text-sm font-semibold text-text-main transition hover:text-lime-700 dark:hover:text-[#C8FF2E]"
          >
            <span>More About MeritIQ</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};
