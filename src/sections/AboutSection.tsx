import React from 'react';
import { ArrowRight, Compass, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '@/components/ui/SectionHeading';

export const AboutSection: React.FC = () => {
  return (
    <section
      id="about"
      className="relative bg-bg-secondary/20 pt-16 pb-10 backdrop-blur-[1px] sm:pt-20 sm:pb-12 dark:bg-bg-secondary/35"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
      />

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="About"
          title="Rethinking Talent Discovery."
          subtitle="Real ability evaluated before credentials enter the room."
        />

        <div className="mt-12 grid gap-10 md:grid-cols-2">
          <div className="border-t-2 border-lime-600 pt-5 dark:border-[#C8FF2E]">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-lime-700 dark:text-[#C8FF2E]">
              <Target className="h-4 w-4" />
              <span>Mission</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-text-main">
              Work Before Pedigree
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              100-point rubrics, 6-format verification quizzes, and timed coding OAs replace resume
              keyword filters.
            </p>
          </div>

          <div className="border-t-2 border-line-subtle/40 pt-5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">
              <Compass className="h-4 w-4" />
              <span>Vision</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-text-main">
              Transparent Human Shortlists
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Structured evidence and SHA-256 proctoring logs support human hiring teams—identities
              unlock only after shortlist lock.
            </p>
          </div>
        </div>

        <div className="mt-9 flex justify-center">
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
