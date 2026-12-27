import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, FileText, X } from 'lucide-react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ docType, onClose }) => {
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    if (!docType) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  const isPrivacy = docType === 'privacy';

  return (
    <AnimatePresence>
      {docType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0 }}
            animate={reducedMotion ? undefined : { opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 16, scale: 0.96 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
            className="relative z-10 w-full max-w-xl rounded-3xl glass-panel gradient-border-box p-6 shadow-glass sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-inset text-lime-700 ring-1 ring-line-subtle/15 dark:text-[#C8FF2E]">
                  {isPrivacy ? <ShieldCheck className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                </div>
                <div>
                  <h2 id="legal-modal-title" className="font-display text-xl font-bold text-text-main">
                    {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
                  </h2>
                  <p className="text-xs text-text-muted">MeritIQ</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal dialog"
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2 text-text-muted hover:text-text-main"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm leading-relaxed text-text-muted">
              {isPrivacy ? (
                <>
                  <p>
                    Personal details—names, emails, and college names—stay hidden from companies
                    during blind screening and unlock only after shortlist lock.
                  </p>
                  <p>
                    Uploaded documents are stored privately and accessed only through authorized
                    links.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Applicants and companies agree to use practical tasks and verification fairly
                    and honestly.
                  </p>
                  <p>
                    New company accounts remain pending until verification checks are completed.
                  </p>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-sm font-medium text-text-main transition hover:border-lime-600/45 dark:hover:border-[#C8FF2E]/45"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
