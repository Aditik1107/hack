import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import {
  isUserEmailVerified,
  resendVerificationEmail,
  verifyEmailOtpCode,
} from '@/services/authService';
import { syncRegistrationDraftToDatabase } from '@/services/onboardingSyncService';
import type { UserRole } from '@/types/auth';
import {
  broadcastEmailVerified,
  clearPendingVerificationInfo,
  getEmailVerifiedEventKey,
  loadPendingVerificationInfo,
  savePendingVerificationInfo,
} from '@/utils/registrationDraft';

interface EmailVerificationPanelProps {
  initialEmail?: string;
  role?: UserRole;
  headlineMessage?: string;
  extraNote?: React.ReactNode;
  showSignOutOption?: boolean;
}

export const EmailVerificationPanel: React.FC<EmailVerificationPanelProps> = ({
  initialEmail,
  role,
  headlineMessage,
  extraNote,
  showSignOutOption = false,
}) => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { authUser, isAuthenticated, isEmailVerified, refreshAccount, signOut } = useAuth();

  const storedPending = loadPendingVerificationInfo();
  const [targetEmail, setTargetEmail] = useState<string>(
    initialEmail?.trim() || authUser?.email || storedPending?.email || ''
  );
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  useEffect(() => {
    const resolved = initialEmail?.trim() || authUser?.email || '';
    if (resolved && !targetEmail) {
      setTargetEmail(resolved);
    }
  }, [authUser?.email, initialEmail, targetEmail]);

  useEffect(() => {
    if (targetEmail.trim()) {
      savePendingVerificationInfo(targetEmail.trim(), role ?? storedPending?.role);
    }
  }, [role, storedPending?.role, targetEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const routeVerifiedUser = async () => {
    const snapshot = await refreshAccount();
    const user = snapshot.authUser;
    if (!snapshot.session || !user || !isUserEmailVerified(user)) {
      return false;
    }

    const syncRes = await syncRegistrationDraftToDatabase(user);
    const updated = syncRes.synced ? await refreshAccount() : snapshot;

    clearPendingVerificationInfo();
    const resolvedRole =
      updated.userRecord?.role ??
      role ??
      (user.user_metadata?.intended_role === 'company' ? 'company' : 'applicant');
    const onboardingDone = Boolean(
      updated.userRecord?.onboarding_completed || syncRes.onboardingCompleted
    );

    const dest =
      resolvedRole === 'company'
        ? onboardingDone
          ? '/company/dashboard'
          : '/company/onboarding'
        : onboardingDone
          ? '/applicant/dashboard'
          : '/applicant/onboarding';

    pushToast({
      title: 'Email Verified & Connected',
      description: 'Opening your MeritIQ workspace...',
      variant: 'success',
    });
    navigate(dest, { replace: true });
    return true;
  };

  // Auto-redirect if this tab already became verified
  useEffect(() => {
    if (isAuthenticated && isEmailVerified) {
      void routeVerifiedUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isEmailVerified]);

  // Cross-tab detection: when user clicks the confirmation link in Gmail (opening a new tab),
  // automatically detect it here and connect this tab too.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== getEmailVerifiedEventKey() || !event.newValue) return;
      void routeVerifiedUser();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const handleResend = async () => {
    const email = targetEmail.trim();
    if (!email) {
      pushToast({
        title: 'Email Required',
        description: 'Enter the email address you registered with first.',
        variant: 'warning',
      });
      return;
    }
    setResending(true);
    const res = await resendVerificationEmail(email);
    setResending(false);
    if (res.ok) {
      setCooldown(60);
      savePendingVerificationInfo(email, role);
    }
    pushToast({
      title: res.ok ? 'Fresh Verification Link Sent' : 'Unable to Resend',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    const connected = await routeVerifiedUser();
    setChecking(false);

    if (!connected) {
      const email = targetEmail.trim();
      pushToast({
        title: 'Sign In to Connect',
        description:
          'If you confirmed your email on another tab or device, sign in with your password to connect.',
        variant: 'info',
      });
      navigate('/login', {
        state: {
          email: email || undefined,
        },
      });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);
    const email = targetEmail.trim();
    const token = otpCode.trim();
    if (!email) {
      setOtpError('Enter your registered email address first.');
      return;
    }
    if (token.length < 6) {
      setOtpError('Enter the 6-digit verification code from your email.');
      return;
    }

    setVerifyingOtp(true);
    const res = await verifyEmailOtpCode(email, token);
    if (!res.ok) {
      setVerifyingOtp(false);
      setOtpError(res.message);
      pushToast({
        title: 'Verification Failed',
        description: res.message,
        variant: 'warning',
      });
      return;
    }

    broadcastEmailVerified(email);
    const connected = await routeVerifiedUser();
    setVerifyingOtp(false);
    if (!connected) {
      navigate('/login', {
        replace: true,
        state: {
          email,
          verifiedMessage: 'Email verified! Sign in with your password to enter your workspace.',
        },
      });
    }
  };

  const emailLocked = Boolean(initialEmail?.trim() || authUser?.email);

  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-bg-inset text-lime-700 ring-1 ring-line-subtle/15 dark:text-[#C8FF2E]">
        <MailCheck className="h-8 w-8" />
      </div>

      <div className="space-y-1.5">
        {headlineMessage && (
          <p className="text-sm font-semibold text-text-main">{headlineMessage}</p>
        )}
        <p className="text-xs leading-relaxed text-text-soft">
          {targetEmail ? (
            <>
              Confirmation email sent to{' '}
              <span className="font-mono font-semibold text-text-main">{targetEmail}</span>.
            </>
          ) : (
            'Enter your registered email to resend a confirmation link, or sign in after confirming.'
          )}
        </p>
        {extraNote}
      </div>

      <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 text-left text-xs text-text-soft">
        <p className="font-semibold text-text-main">How to verify &amp; connect:</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed text-text-muted">
          <li>
            Open the <strong className="text-text-main">newest</strong> email from MeritIQ (check{' '}
            <strong className="text-text-main">Spam</strong> or{' '}
            <strong className="text-text-main">Promotions</strong> if it does not appear in Primary).
          </li>
          <li>
            Click <strong className="text-text-main">Confirm your mail</strong> — your account will
            verify and open your workspace automatically.
          </li>
          <li>
            Avoid requesting multiple links in a row: each new link replaces older emails.
          </li>
        </ol>
      </div>

      {!emailLocked && (
        <div className="text-left">
          <FormInput
            label="Registered Email Address"
            type="email"
            placeholder="you@example.com"
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
          />
        </div>
      )}

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
        <MagneticButton
          variant="primary"
          disabled={checking || resending || verifyingOtp}
          onClick={() => void handleCheckStatus()}
        >
          {checking ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Checking Status...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>I Verified My Email</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </MagneticButton>

        <button
          type="button"
          disabled={resending || cooldown > 0 || checking}
          onClick={() => void handleResend()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-lime-600/50 disabled:opacity-55 dark:hover:border-[#C8FF2E]/50"
        >
          <RefreshCw className={resending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          <span>
            {resending
              ? 'Sending...'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend Link'}
          </span>
        </button>
      </div>

      {/* Optional 6-digit OTP verification code fallback */}
      <div className="border-t border-line-subtle/10 pt-3">
        <button
          type="button"
          onClick={() => setShowOtpBox((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition hover:text-text-main"
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>
            {showOtpBox ? 'Hide verification code box' : 'Have a 6-digit verification code instead?'}
          </span>
        </button>

        {showOtpBox && (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="mt-3 space-y-3 text-left">
            <FormInput
              label="6-Digit Verification Code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter code from your email"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
            />
            {otpError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{otpError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={verifyingOtp}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-lime-600/40 bg-lime-500/15 px-4 py-2.5 text-xs font-semibold text-lime-900 transition hover:bg-lime-500/25 disabled:opacity-55 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E] dark:hover:bg-[#C8FF2E]/25"
            >
              {verifyingOtp ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Verifying Code...</span>
                </>
              ) : (
                <span>Verify Code &amp; Connect</span>
              )}
            </button>
          </form>
        )}
      </div>

      {showSignOutOption && authUser && (
        <button
          type="button"
          onClick={() => void signOut().then(() => navigate('/login'))}
          className="text-xs font-medium text-text-muted hover:text-text-main"
        >
          Sign out &amp; switch account
        </button>
      )}
    </div>
  );
};
