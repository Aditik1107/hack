import React from 'react';
import { ArrowRight, Compass, Cpu, HeartHandshake, Scale, ShieldCheck, Target } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { TiltCard } from '@/components/cards/TiltCard';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ABOUT_PRINCIPLES, TRUST_PRINCIPLES } from '@/data/demoData';

const PRINCIPLE_ICONS = [Scale, Target, Cpu, HeartHandshake];

export const About: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="relative overflow-hidden pt-28 pb-20 sm:pt-36">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-ambient-grid opacity-55" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="About"
          title="Rethinking Talent Discovery."
          subtitle="Evaluating real ability before credentials enter the room."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="glass-panel gradient-border-box rounded-3xl p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-bg-inset text-text-main ring-1 ring-line-subtle/15">
              <Target className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-text-main">Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Give every candidate a fair chance to be judged on skills and practical work—before
              college labels shape the decision.
            </p>
          </div>

          <div className="glass-panel gradient-border-box rounded-3xl p-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 ring-1 ring-lime-500/25 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/25">
              <Compass className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-text-main">Vision</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Make blind, evidence-based hiring the standard for discovering capable talent.
            </p>
          </div>
        </div>

        <div className="mt-14">
          <h2 className="text-center font-display text-2xl font-bold text-text-main sm:text-3xl">
            Core Principles
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ABOUT_PRINCIPLES.map((item, idx) => {
              const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
              return (
                <TiltCard key={item.title} className="p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-inset text-text-main ring-1 ring-line-subtle/15">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-text-main">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-text-muted sm:text-sm">
                    {item.description}
                  </p>
                </TiltCard>
              );
            })}
          </div>
        </div>

        <div className="mt-14 glass-panel rounded-3xl p-7 sm:p-9">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-lime-700 dark:text-[#C8FF2E]" />
            <h2 className="font-display text-2xl font-bold text-text-main">
              Fairness Safeguards
            </h2>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {TRUST_PRINCIPLES.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-line-subtle/10 bg-bg-inset p-4"
              >
                <h3 className="text-sm font-bold text-text-main">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-text-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-wrap justify-center gap-4">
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
            onClick={() => navigate('/how-it-works')}
          >
            <span>How It Works</span>
          </MagneticButton>
        </div>
      </div>
    </div>
  );
};
