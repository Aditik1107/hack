import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BrainCircuit, Briefcase, CheckSquare, FileCode2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { HOW_IT_WORKS_STEPS } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

const STEP_ICONS = [UserPlus, Briefcase, FileCode2, BrainCircuit, CheckSquare];

export const HowItWorksSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();
  const [activeStep, setActiveStep] = useState(0);

  return (
    <section id="how-it-works" className="relative bg-bg-secondary/45 py-20 backdrop-blur-[2px] sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="How It Works"
          title="5 Steps to Fair Hiring."
          subtitle="Blind screening from profile to locked shortlist."
        />

        <div className="relative mt-16">
          <div
            aria-hidden="true"
            className="absolute left-6 top-6 bottom-6 hidden w-px bg-gradient-to-b from-line-subtle/35 via-line-subtle/20 to-[#C8FF2E]/70 md:block lg:left-1/2"
          />

          <div className="space-y-8">
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const Icon = STEP_ICONS[idx];
              const isActive = activeStep === idx;
              const isLeft = idx % 2 === 0;

              return (
                <motion.div
                  key={item.step}
                  initial={reducedMotion ? undefined : { opacity: 0, y: 24 }}
                  whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: idx * 0.06 }}
                  className={cn(
                    'relative flex flex-col md:pl-16 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:pl-0'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    aria-label={`Select Step ${item.step}: ${item.title}`}
                    className={cn(
                      'mb-3 flex h-11 w-11 items-center justify-center rounded-xl border bg-bg-card font-mono text-sm font-bold transition-colors md:absolute md:left-0 md:top-5 md:mb-0 lg:left-1/2 lg:-translate-x-1/2',
                      isActive
                        ? 'border-lime-600/80 text-lime-700 ring-2 ring-lime-600/20 dark:border-[#C8FF2E]/80 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/20'
                        : 'border-line-subtle/20 text-text-soft hover:border-line-subtle/45 hover:text-text-main'
                    )}
                  >
                    {item.step}
                  </button>

                  <div
                    onClick={() => setActiveStep(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveStep(idx);
                      }
                    }}
                    className={cn(
                      'cursor-pointer rounded-xl border bg-bg-card/90 p-5 transition-colors duration-200 sm:p-6',
                      isLeft ? 'lg:col-start-1 lg:mr-6' : 'lg:col-start-2 lg:ml-6',
                      isActive
                        ? 'border-line-subtle/30 border-l-2 border-l-lime-600 dark:border-l-[#C8FF2E]'
                        : 'border-line-subtle/15 hover:border-line-subtle/30'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-subtle/15 bg-bg-inset text-text-main">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                            Step {item.step}
                          </p>
                          <h3 className="font-display text-lg font-bold text-text-main sm:text-xl">
                            {item.title}
                          </h3>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                        {item.tag}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-text-muted">
                      {item.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            to="/how-it-works"
            className="inline-flex items-center gap-2 rounded-full border border-line-subtle/20 bg-bg-card/85 px-5 py-3 text-sm font-semibold text-text-main transition hover:border-[#C8FF2E]/60 hover:shadow-glow-lime"
          >
            <span>See Full Workflow</span>
            <ArrowRight className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          </Link>
        </div>
      </div>
    </section>
  );
};
