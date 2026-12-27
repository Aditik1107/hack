import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Cpu, HeartHandshake, Scale, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TiltCard } from '@/components/cards/TiltCard';
import { ABOUT_PRINCIPLES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const PRINCIPLE_ICONS = [Scale, Target, Cpu, HeartHandshake];

export const AboutSection: React.FC = () => {
  const reducedMotion = useReducedMotionPreference();

  return (
    <section id="about" className="relative bg-bg-secondary/45 py-20 backdrop-blur-[2px] sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="About"
          title="Rethinking Talent Discovery."
          subtitle="Evaluating real ability before credentials enter the room."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
            className="glass-panel gradient-border-box rounded-3xl p-7"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line-subtle/15 bg-bg-inset text-lime-700 dark:text-[#C8FF2E]">
              <Target className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-text-main">Mission</h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Replace pedigree screening with blind, skill-first evidence for every candidate.
            </p>
          </motion.div>

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="glass-panel gradient-border-box rounded-3xl p-7"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line-subtle/15 bg-bg-inset text-text-main">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-text-main">Vision</h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Hiring anchored in real work and transparent verification rather than institutional labels.
            </p>
          </motion.div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ABOUT_PRINCIPLES.map((principle, idx) => {
            const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
            return (
              <TiltCard key={principle.title} className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-inset text-lime-700 dark:text-[#C8FF2E] ring-1 ring-line-subtle/10">
                  <Icon className="h-5 w-5" />
                </div>
                <h4 className="mt-4 font-display text-lg font-bold text-text-main">
                  {principle.title}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-text-muted sm:text-sm">
                  {principle.description}
                </p>
              </TiltCard>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center">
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
