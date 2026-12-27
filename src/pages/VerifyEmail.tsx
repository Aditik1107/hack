import React, { useState } from 'react';
import { MailCheck, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { useToast } from '@/components/ui/ToastProvider';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { resendVerificationEmail } from '@/services/authService';

export const VerifyEmail: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { authUser, refreshAccount, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const email = authUser?.email ?? '';

  const handleResend = async () => {
    if (!email) return;
    setBusy(true);
    const res = await resendVerificationEmail(email);
    setBusy(false);
    pushToast({
      title: res.ok ? 'Verification Email Sent' : 'Unable to Send',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  const handleCheck = async () => {
    setBusy(true);
    await refreshAccount();
    setBusy(false);
    navigate('/login');
  };

  return (
    <AuthShell
      badge="Verify Email"
      title="Confirm Your Email"
      subtitle="Verify your email to access your workspace."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-bg-inset text-lime-700 ring-1 ring-line-subtle/15 dark:text-[#C8FF2E]">
          <MailCheck className="h-8 w-8" />
        </div>
        <p className="text-sm text-text-soft">
          {email ? (
            <>
              We sent a confirmation link to{' '}
              <span className="font-mono font-semibold text-text-main">{email}</span>.
            </>
          ) : (
            'Open the verification link in your inbox, then sign in to continue.'
          )}
        </p>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
          <MagneticButton variant="primary" disabled={busy} onClick={() => void handleCheck()}>
            <RefreshCw className="h-4 w-4" />
            <span>I Verified My Email</span>
          </MagneticButton>
          {email && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResend()}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
            >
              Resend Link
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void signOut().then(() => navigate('/login'))}
          className="text-xs font-medium text-text-muted hover:text-text-main"
        >
          Sign out &amp; switch account
        </button>
      </div>
    </AuthShell>
  );
};
