import React, { useEffect, useRef, useState } from 'react';
import type { EmailOtpType, Session } from '@supabase/supabase-js';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  ensureBaseProfileRecord,
  exchangeAuthCodeForSession,
  resendVerificationEmail,
  setInitialOAuthRole,
  verifyEmailTokenHash,
} from '@/services/authService';
import { syncRegistrationDraftToDatabase } from '@/services/onboardingSyncService';
import type { UserRole } from '@/types/auth';
import {
  broadcastEmailVerified,
  clearPendingOAuthRole,
  clearPendingVerificationInfo,
  loadPendingOAuthRole,
  loadPendingVerificationInfo,
} from '@/utils/registrationDraft';

type CallbackStatus = 'verifying' | 'choose_role' | 'connected' | 'error';

const VALID_OTP_TYPES: ReadonlySet<string> = new Set([
  'signup',
  'email',
  'recovery',
  'invite',
  'magiclink',
  'email_change',
]);

function parseAuthParams(): {
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  next: string | null;
  oauthRole: UserRole | null;
  accessToken: string | null;
  refreshToken: string | null;
  errorCode: string | null;
  errorDescription: string | null;
} {
  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(rawHash);

  const rawOAuthRole = searchParams.get('oauth_role') ?? hashParams.get('oauth_role');
  const oauthRole: UserRole | null =
    rawOAuthRole === 'applicant' || rawOAuthRole === 'company' ? rawOAuthRole : null;

  return {
    code: searchParams.get('code') ?? hashParams.get('code'),
    tokenHash: searchParams.get('token_hash') ?? hashParams.get('token_hash'),
    type: searchParams.get('type') ?? hashParams.get('type'),
    next: searchParams.get('next') ?? hashParams.get('next'),
    oauthRole,
    accessToken: hashParams.get('access_token') ?? searchParams.get('access_token'),
    refreshToken: hashParams.get('refresh_token') ?? searchParams.get('refresh_token'),
    errorCode:
      searchParams.get('error_code') ??
      hashParams.get('error_code') ??
      searchParams.get('error') ??
      hashParams.get('error'),
    errorDescription:
      searchParams.get('error_description') ?? hashParams.get('error_description'),
  };
}

async function waitForActiveSession(timeoutMs = 3000): Promise<Session | null> {
  const client = supabase;
  if (!client) return null;

  const initial = await client.auth.getSession();
  if (initial.data.session) return initial.data.session;

  return new Promise<Session | null>((resolve) => {
    let settled = false;
    const finish = (s: Session | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      listener.subscription.unsubscribe();
      resolve(s);
    };

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession) finish(nextSession);
    });

    const timer = window.setTimeout(async () => {
      const retry = await client.auth.getSession();
      finish(retry.data.session ?? null);
    }, timeoutMs);
  });
}

export const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { refreshAccount } = useAuth();
  const startedRef = useRef(false);

  const pendingInfo = loadPendingVerificationInfo();
  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [isOAuthFlow, setIsOAuthFlow] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState('');
  const [choosingRole, setChoosingRole] = useState<UserRole | null>(null);
  const [statusHeadline, setStatusHeadline] = useState('Connecting Your Account...');
  const [statusDetail, setStatusDetail] = useState(
    'Confirming your authentication and connecting your MeritIQ workspace.'
  );
  const [resendEmail, setResendEmail] = useState(pendingInfo?.email ?? '');
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const processCallback = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setStatus('error');
        setStatusHeadline('Authentication Service Unavailable');
        setStatusDetail(
          'Supabase credentials are missing in this environment. Return to login once configured.'
        );
        return;
      }

      const params = parseAuthParams();
      const storedOAuthRole = loadPendingOAuthRole();
      const resolvedOAuthRole = params.oauthRole ?? storedOAuthRole;
      const isRecoveryFlow =
        params.type === 'recovery' || params.next === '/reset-password';

      // 1. Handle explicit Supabase auth callback errors (expired email link OR cancelled OAuth)
      if (params.errorCode || params.errorDescription) {
        const cleanDesc = (params.errorDescription ?? params.errorCode ?? '')
          .replace(/\+/g, ' ')
          .trim();
        const lowerDesc = cleanDesc.toLowerCase();
        const looksLikeOAuthCancel =
          Boolean(resolvedOAuthRole) ||
          lowerDesc.includes('provider') ||
          lowerDesc.includes('google') ||
          lowerDesc.includes('denied') ||
          lowerDesc.includes('cancel');
        const isExpired =
          !looksLikeOAuthCancel &&
          (lowerDesc.includes('expired') ||
            lowerDesc.includes('invalid') ||
            params.errorCode === 'otp_expired' ||
            params.errorCode === 'access_denied');

        clearPendingOAuthRole();
        window.history.replaceState({}, document.title, '/auth/callback');
        setIsOAuthFlow(looksLikeOAuthCancel);
        setStatus('error');
        setStatusHeadline(
          looksLikeOAuthCancel
            ? 'Google Sign-In Did Not Complete'
            : isExpired
              ? 'Verification Link Expired or Already Used'
              : 'Verification Could Not Complete'
        );
        setStatusDetail(
          looksLikeOAuthCancel
            ? cleanDesc || 'Google Sign-In was cancelled or could not be completed. You can try again from the sign-in page.'
            : isExpired
              ? 'This confirmation link has expired, was already clicked, or was replaced by a newer email. Send a fresh link below and click the newest email in your inbox.'
              : cleanDesc || 'Please request a new verification link below.'
        );
        return;
      }

      let activeSession: Session | null = null;

      // 2. Token-hash flow (?token_hash=...&type=signup|email|recovery)
      if (params.tokenHash && params.type && VALID_OTP_TYPES.has(params.type)) {
        const res = await verifyEmailTokenHash(
          params.tokenHash,
          params.type as EmailOtpType
        );
        if (!res.ok) {
          window.history.replaceState({}, document.title, '/auth/callback');
          setStatus('error');
          setStatusHeadline('Verification Link Invalid or Expired');
          setStatusDetail(res.message);
          return;
        }
        activeSession = res.data?.session ?? null;
      }
      // 3. PKCE code flow (?code=...) — used by both Google OAuth and PKCE email links
      else if (params.code) {
        const res = await exchangeAuthCodeForSession(params.code);
        if (!res.ok) {
          const existing = await supabase.auth.getSession();
          if (existing.data.session) {
            activeSession = existing.data.session;
          } else {
            clearPendingOAuthRole();
            window.history.replaceState({}, document.title, '/auth/callback');
            setIsOAuthFlow(Boolean(resolvedOAuthRole));
            setStatus('error');
            setStatusHeadline('Could Not Connect Session');
            setStatusDetail(
              resolvedOAuthRole
                ? 'Your Google sign-in session could not be exchanged. Please return to Sign In and try Google Sign-In again.'
                : 'If you opened this verification link in a different browser or device, your email may still be verified—try signing in with your password, or request a fresh link below.'
            );
            return;
          }
        } else {
          activeSession = res.data?.session ?? null;
        }
      }
      // 4. Implicit hash tokens (#access_token=...&refresh_token=...)
      else if (params.accessToken && params.refreshToken) {
        const existing = await supabase.auth.getSession();
        if (existing.data.session) {
          activeSession = existing.data.session;
        } else {
          const { data, error } = await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          });
          if (error) {
            clearPendingOAuthRole();
            window.history.replaceState({}, document.title, '/auth/callback');
            setStatus('error');
            setStatusHeadline('Session Could Not Be Connected');
            setStatusDetail(error.message);
            return;
          }
          activeSession = data.session;
        }
      }
      // 5. Fallback: wait briefly for supabase-js detectSessionInUrl auto-hydration
      if (!activeSession) {
        activeSession = await waitForActiveSession(2800);
      }

      // Strip sensitive tokens from URL bar immediately
      window.history.replaceState({}, document.title, '/auth/callback');

      if (!activeSession?.user) {
        clearPendingOAuthRole();
        setStatus('error');
        setStatusHeadline('No Active Authentication Session');
        setStatusDetail(
          'Your account may already be verified. Return to Sign In to continue, or request a fresh confirmation link below.'
        );
        return;
      }

      const isGoogleProvider =
        activeSession.user.app_metadata?.provider === 'google' ||
        (Array.isArray(activeSession.user.app_metadata?.providers) &&
          activeSession.user.app_metadata.providers.includes('google') &&
          !params.tokenHash &&
          !params.type);

      setIsOAuthFlow(isGoogleProvider);
      setConnectedEmail(activeSession.user.email ?? '');
      setStatusHeadline(
        isGoogleProvider
          ? 'Google Account Connected! Opening Workspace...'
          : 'Email Verified! Connecting Account...'
      );
      setStatusDetail('Syncing your profile details and opening your MeritIQ workspace.');

      await ensureBaseProfileRecord(activeSession.user);
      const draftResult = await syncRegistrationDraftToDatabase(activeSession.user);
      let snapshot = await refreshAccount();

      broadcastEmailVerified(activeSession.user.email);
      clearPendingVerificationInfo();

      if (isRecoveryFlow) {
        clearPendingOAuthRole();
        setStatus('connected');
        pushToast({
          title: 'Recovery Link Verified',
          description: 'Set your new password below.',
          variant: 'success',
        });
        navigate('/reset-password', { replace: true });
        return;
      }

      const onboardingDone = Boolean(
        snapshot.userRecord?.onboarding_completed || draftResult.onboardingCompleted
      );

      // Handle role assignment for first-time Google OAuth sign-ins
      if (isGoogleProvider && !onboardingDone) {
        if (resolvedOAuthRole) {
          if (snapshot.userRecord?.role !== resolvedOAuthRole) {
            const roleRes = await setInitialOAuthRole(resolvedOAuthRole);
            if (roleRes.ok) {
              snapshot = await refreshAccount();
            }
          }
          clearPendingOAuthRole();
        } else {
          // Brand-new Google user clicked "Sign in with Google" on /login — let them pick Applicant vs Company once
          setStatus('choose_role');
          setStatusHeadline('Choose Your MeritIQ Workspace');
          setStatusDetail('Select how you want to use MeritIQ with your Google account.');
          return;
        }
      } else {
        clearPendingOAuthRole();
      }

      setStatus('connected');

      const role =
        snapshot.userRecord?.role ??
        resolvedOAuthRole ??
        (activeSession.user.user_metadata?.intended_role === 'company'
          ? 'company'
          : 'applicant');

      pushToast({
        title: isGoogleProvider ? 'Signed In with Google' : 'Email Verified & Connected',
        description: draftResult.synced
          ? 'Your registration details were restored automatically.'
          : 'Welcome to MeritIQ!',
        variant: 'success',
      });

      const targetPath =
        role === 'company'
          ? onboardingDone
            ? '/company/dashboard'
            : '/company/onboarding'
          : onboardingDone
            ? '/applicant/dashboard'
            : '/applicant/onboarding';

      window.setTimeout(() => {
        navigate(targetPath, { replace: true });
      }, 450);
    };

    void processCallback();
  }, [navigate, pushToast, refreshAccount]);

  const handleSelectInitialRole = async (selectedRole: UserRole) => {
    setChoosingRole(selectedRole);
    const res = await setInitialOAuthRole(selectedRole);
    if (!res.ok) {
      setChoosingRole(null);
      pushToast({
        title: 'Workspace Setup Error',
        description: res.message,
        variant: 'warning',
      });
      return;
    }

    clearPendingOAuthRole();
    await refreshAccount();
    setStatus('connected');
    pushToast({
      title: 'Signed In with Google',
      description:
        selectedRole === 'company'
          ? 'Complete your company setup to launch blind hiring campaigns.'
          : 'Complete your skill profile to start applying blindly.',
      variant: 'success',
    });
    navigate(
      selectedRole === 'company' ? '/company/onboarding' : '/applicant/onboarding',
      { replace: true }
    );
  };

  const handleResend = async () => {
    const email = resendEmail.trim();
    if (!email) {
      pushToast({
        title: 'Enter Email Address',
        description: 'Enter the email address you registered with to send a fresh link.',
        variant: 'warning',
      });
      return;
    }
    setResending(true);
    const res = await resendVerificationEmail(email);
    setResending(false);
    if (res.ok) {
      setCooldown(60);
    }
    pushToast({
      title: res.ok ? 'Fresh Verification Link Sent' : 'Could Not Resend',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  return (
    <AuthShell
      badge={isOAuthFlow ? 'Google Sign-In' : 'Account Verification'}
      title={statusHeadline}
      subtitle={
        status === 'verifying'
          ? 'Please wait a moment while we complete your authentication.'
          : status === 'choose_role'
            ? connectedEmail
              ? `Signed in as ${connectedEmail}. Pick your workspace to continue.`
              : 'Pick your workspace role to continue.'
            : status === 'connected'
              ? 'Redirecting you directly into MeritIQ.'
              : isOAuthFlow
                ? 'Return to Sign In to retry Google authentication.'
                : 'Request a fresh confirmation link or sign in below.'
      }
      maxWidthClass="max-w-lg"
    >
      {status === 'verifying' && (
        <div className="space-y-4 py-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-bg-inset text-lime-700 ring-1 ring-line-subtle/15 dark:text-[#C8FF2E]">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
          <p className="text-sm text-text-soft">{statusDetail}</p>
        </div>
      )}

      {status === 'choose_role' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={choosingRole !== null}
              onClick={() => void handleSelectInitialRole('applicant')}
              className="group flex flex-col items-start rounded-2xl border border-line-subtle/20 bg-bg-inset p-4 text-left transition hover:border-lime-600/60 hover:bg-bg-card disabled:opacity-55 dark:hover:border-[#C8FF2E]/60"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                {choosingRole === 'applicant' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <UserCheck className="h-5 w-5" />
                )}
              </span>
              <span className="mt-3 font-display text-base font-bold text-text-main">
                Applicant
              </span>
              <span className="mt-1 text-xs leading-relaxed text-text-muted">
                Build a blind skill profile, solve assignments, and get shortlisted on merit.
              </span>
            </button>

            <button
              type="button"
              disabled={choosingRole !== null}
              onClick={() => void handleSelectInitialRole('company')}
              className="group flex flex-col items-start rounded-2xl border border-line-subtle/20 bg-bg-inset p-4 text-left transition hover:border-lime-600/60 hover:bg-bg-card disabled:opacity-55 dark:hover:border-[#C8FF2E]/60"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-500/15 text-text-main dark:bg-white/10">
                {choosingRole === 'company' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Building2 className="h-5 w-5" />
                )}
              </span>
              <span className="mt-3 font-display text-base font-bold text-text-main">
                Company
              </span>
              <span className="mt-1 text-xs leading-relaxed text-text-muted">
                Launch blind hiring campaigns, score submissions, and unlock verified shortlists.
              </span>
            </button>
          </div>
        </div>
      )}

      {status === 'connected' && (
        <div className="space-y-4 py-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 ring-1 ring-lime-600/30 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/30">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="text-sm font-semibold text-text-main">
            {isOAuthFlow
              ? 'Your Google account is connected.'
              : 'Your email is verified and your account is connected.'}
          </p>
          <p className="text-xs text-text-muted">{statusDetail}</p>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
            <p className="leading-relaxed">{statusDetail}</p>
          </div>

          {!isOAuthFlow && (
            <div className="space-y-3 rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
                <MailCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                <span>Resend Fresh Verification Link</span>
              </div>
              <FormInput
                label="Registered Email Address"
                type="email"
                placeholder="you@example.com"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
              />
              <button
                type="button"
                disabled={resending || cooldown > 0}
                onClick={() => void handleResend()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line-subtle/15 bg-bg-card px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-lime-600/50 disabled:opacity-55 dark:hover:border-[#C8FF2E]/50"
              >
                <RefreshCw className={resending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                <span>
                  {resending
                    ? 'Sending Fresh Link...'
                    : cooldown > 0
                      ? `Resend Available in ${cooldown}s`
                      : 'Send Fresh Verification Email'}
                </span>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <MagneticButton
              variant="primary"
              className="w-full sm:w-auto"
              onClick={() =>
                navigate('/login', {
                  replace: true,
                  state: { email: resendEmail.trim() || undefined },
                })
              }
            >
              <span>Go to Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
            {!isOAuthFlow && (
              <Link
                to="/verify-email"
                state={{ email: resendEmail.trim() || undefined }}
                className="inline-flex items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
              >
                Enter 6-Digit Code Instead
              </Link>
            )}
          </div>
        </div>
      )}
    </AuthShell>
  );
};
