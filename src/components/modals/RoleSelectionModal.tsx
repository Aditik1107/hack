import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Building2, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TiltCard } from '@/components/cards/TiltCard';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

interface RoleSelectionModalProps {
  open: boolean;
  onClose: () => void;
}

export const RoleSelectionModal: React.FC<RoleSelectionModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleSelect = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-modal-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0 }}
            animate={reducedMotion ? undefined : { opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 18 }}
            animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl glass-panel gradient-border-box p-6 shadow-glass sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-line-subtle/15 bg-bg-inset px-3 py-1 text-xs font-medium text-text-soft">
                  <ShieldCheck className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  <span>Choose Your Path</span>
                </div>
                <h2
                  id="role-modal-title"
                  className="mt-3 font-display text-2xl font-bold text-text-main sm:text-3xl"
                >
                  Join MeritIQ
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  Choose your account type to continue.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close role selection modal"
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2 text-text-muted transition hover:text-text-main"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <TiltCard
                onClick={() => handleSelect('/register/applicant')}
                className="group cursor-pointer p-6 transition-all hover:border-lime-600/45 hover:shadow-glow-lime dark:hover:border-[#C8FF2E]/45"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 ring-1 ring-lime-500/25 transition-transform duration-300 group-hover:scale-105 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/25">
                  <UserCheck className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-text-main">
                  Applicant
                </h3>
                <p className="mt-2 min-h-[40px] text-sm leading-relaxed text-text-muted">
                  Apply anonymously and showcase your skills.
                </p>
                <div className="cta-pill-glow mt-6 w-full">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect('/register/applicant');
                    }}
                    className="relative inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-subtle/20 bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white transition group-hover:-translate-y-0.5 dark:bg-[#F3F4F6] dark:text-[#090A0B]"
                  >
                    <span>Join as Applicant</span>
                    <ArrowRight className="h-4 w-4 text-[#C8FF2E] transition-transform group-hover:translate-x-0.5 dark:text-[#090A0B]" />
                  </button>
                </div>
              </TiltCard>

              <TiltCard
                onClick={() => handleSelect('/register/company')}
                className="group cursor-pointer p-6 transition-all hover:border-line-subtle/35 hover:shadow-glow-silver"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bg-inset text-text-main ring-1 ring-line-subtle/15 transition-transform duration-300 group-hover:scale-105">
                  <Building2 className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-text-main">
                  Company
                </h3>
                <p className="mt-2 min-h-[40px] text-sm leading-relaxed text-text-muted">
                  Hire talent through practical work and blind screening.
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect('/register/company');
                  }}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-subtle/20 bg-bg-inset px-4 py-2.5 text-sm font-semibold text-text-main transition group-hover:border-line-subtle/40 group-hover:bg-bg-card"
                >
                  <span>Join as Company</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </TiltCard>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
