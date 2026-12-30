import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Check, Copy, Loader2, UserCheck, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { signInWithPassword } from '@/services/authService';

interface DemoCredentialsModalProps {
  open: boolean;
  onClose: () => void;
}

export const DemoCredentialsModal: React.FC<DemoCredentialsModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { isAuthenticated, role, signOut, refreshAccount } = useAuth();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [signingRole, setSigningRole] = useState<'applicant' | 'company' | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleCopy = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const handleOpenDemoLogin = async (demoRole: 'applicant' | 'company') => {
    setSigningRole(demoRole);
    const email = demoRole === 'applicant' ? 'applicant@meritiq.demo' : 'company@meritiq.demo';

    if (isAuthenticated && role !== demoRole) {
      await signOut();
    }

    const res = await signInWithPassword(email, 'MeritIQ2026!', true);
    if (res.ok) {
      await refreshAccount();
      setSigningRole(null);
      onClose();
      pushToast({
        title: demoRole === 'company' ? 'Signed in as Company Demo' : 'Signed in as Applicant Demo',
        description:
          demoRole === 'company'
            ? 'Opening Company Recruiter Workspace...'
            : 'Opening Applicant Candidate Workspace...',
        variant: 'success',
      });
      navigate(demoRole === 'company' ? '/company/dashboard' : '/applicant/dashboard', {
        replace: true,
      });
      return;
    }

    setSigningRole(null);
    onClose();
    navigate('/login', { state: { demoRole } });
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MeritIQ Demo Credentials"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-lime-700 dark:text-[#C8FF2E]">
              Live Cloud Supabase Accounts
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Demo Login Credentials
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Test both Applicant and Company workspaces directly with pre-seeded data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo credentials"
            className="rounded-xl border border-line-subtle/20 bg-bg-card p-1.5 text-text-muted hover:text-text-main"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {/* Applicant Demo Card */}
          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/80 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-text-main">Applicant Demo</p>
                <p className="font-mono text-[10px] text-text-muted">Candidate Workspace</p>
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5">
                <span className="truncate text-text-main">applicant@meritiq.demo</span>
                <button
                  type="button"
                  onClick={() => handleCopy('app-email', 'applicant@meritiq.demo')}
                  className="shrink-0 text-text-muted hover:text-text-main"
                  aria-label="Copy applicant email"
                >
                  {copiedKey === 'app-email' ? (
                    <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5">
                <span className="text-text-soft">MeritIQ2026!</span>
                <button
                  type="button"
                  onClick={() => handleCopy('app-pass', 'MeritIQ2026!')}
                  className="shrink-0 text-text-muted hover:text-text-main"
                  aria-label="Copy applicant password"
                >
                  {copiedKey === 'app-pass' ? (
                    <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={signingRole !== null}
              onClick={() => void handleOpenDemoLogin('applicant')}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-semibold text-white transition hover:ring-1 hover:ring-[#C8FF2E] disabled:opacity-60 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
            >
              {signingRole === 'applicant' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {signingRole === 'applicant' ? 'Signing in...' : 'Fill & Login as Applicant'}
              </span>
            </button>
          </div>

          {/* Company Demo Card */}
          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/80 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-text-main">Company Demo</p>
                <p className="font-mono text-[10px] text-text-muted">Recruiter Workspace</p>
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5">
                <span className="truncate text-text-main">company@meritiq.demo</span>
                <button
                  type="button"
                  onClick={() => handleCopy('comp-email', 'company@meritiq.demo')}
                  className="shrink-0 text-text-muted hover:text-text-main"
                  aria-label="Copy company email"
                >
                  {copiedKey === 'comp-email' ? (
                    <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5">
                <span className="text-text-soft">MeritIQ2026!</span>
                <button
                  type="button"
                  onClick={() => handleCopy('comp-pass', 'MeritIQ2026!')}
                  className="shrink-0 text-text-muted hover:text-text-main"
                  aria-label="Copy company password"
                >
                  {copiedKey === 'comp-pass' ? (
                    <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={signingRole !== null}
              onClick={() => void handleOpenDemoLogin('company')}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-semibold text-white transition hover:ring-1 hover:ring-[#C8FF2E] disabled:opacity-60 dark:bg-[#C8FF2E] dark:text-[#090A0B]"
            >
              {signingRole === 'company' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {signingRole === 'company' ? 'Signing in...' : 'Fill & Login as Company'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle/15 pt-3 text-[11px] text-text-muted">
          <span>Zero-login sandbox routes:</span>
          <div className="flex items-center gap-3 font-mono">
            <Link
              to="/demo"
              onClick={onClose}
              className="font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
            >
              /demo (Blind Comparison)
            </Link>
            <Link
              to="/reviewer"
              onClick={onClose}
              className="font-semibold text-text-main hover:underline"
            >
              /reviewer (Review Queue)
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
