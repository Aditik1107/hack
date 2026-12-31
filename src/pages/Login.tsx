import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, Loader2, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { getRememberMePreference } from '@/lib/supabase';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/schemas/authSchema';
import {
  resendVerificationEmail,
  signInWithGoogle,
  signInWithPassword,
} from '@/services/authService';
import { syncRegistrationDraftToDatabase } from '@/services/onboardingSyncService';
import { savePendingVerificationInfo } from '@/utils/registrationDraft';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const {
    isAuthenticated,
    isEmailVerified,
    role,
    onboardingCompleted,
    loading,
    refreshAccount,
    signOut,
  } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resendingLink, setResendingLink] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifiedBanner, setVerifiedBanner] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: getRememberMePreference(),
    },
  });

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  // Auto-fill if redirected from Demo Credentials modal or Verify Email flow; sign out conflicting demo session
  useEffect(() => {
    const state = location.state as {
      demoRole?: 'applicant' | 'company';
      email?: string;
      verifiedMessage?: string;
    } | null;

    if (state?.demoRole && isAuthenticated && role && role !== state.demoRole) {
      void signOut();
    }

    if (state?.demoRole === 'applicant') {
      setValue('email', 'applicant@meritiq.demo', { shouldValidate: true });
      setValue('password', 'MeritIQ2026!', { shouldValidate: true });
    } else if (state?.demoRole === 'company') {
      setValue('email', 'company@meritiq.demo', { shouldValidate: true });
      setValue('password', 'MeritIQ2026!', { shouldValidate: true });
    } else if (state?.email) {
      setValue('email', state.email, { shouldValidate: false });
    }

    if (state?.verifiedMessage) {
      setVerifiedBanner(state.verifiedMessage);
    }
  }, [location.state, setValue, isAuthenticated, role, signOut]);

  // Automatically route authenticated users to their role-specific destination
  useEffect(() => {
    const demoRole = (location.state as { demoRole?: 'applicant' | 'company' } | null)?.demoRole;
    if (loading || !isAuthenticated) return;
    if (demoRole && role && role !== demoRole) return;

    if (!isEmailVerified) {
      navigate('/verify-email', { replace: true });
      return;
    }

    if (role === 'applicant') {
      navigate(onboardingCompleted ? '/applicant/dashboard' : '/applicant/onboarding', {
        replace: true,
      });
    } else if (role === 'company') {
      navigate(onboardingCompleted ? '/company/dashboard' : '/company/onboarding', {
        replace: true,
      });
    }
  }, [loading, isAuthenticated, isEmailVerified, role, onboardingCompleted, navigate]);

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setUnconfirmedEmail(null);
    const res = await signInWithPassword(values.email, values.password, values.rememberMe ?? true);

    if (!res.ok) {
      setAuthError(res.message);
      if (res.code === 'email_not_confirmed') {
        const email = values.email.trim();
        setUnconfirmedEmail(email);
        savePendingVerificationInfo(email);
      }
      pushToast({ title: 'Login Failed', description: res.message, variant: 'warning' });
      return;
    }

    if (res.data?.user) {
      await syncRegistrationDraftToDatabase(res.data.user);
    }
    await refreshAccount();
    pushToast({
      title: 'Welcome back to MeritIQ',
      description: 'Restoring your role workspace...',
      variant: 'success',
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setUnconfirmedEmail(null);
    setGoogleLoading(true);
    const res = await signInWithGoogle(getValues('rememberMe') ?? true);
    if (!res.ok) {
      setGoogleLoading(false);
      setAuthError(res.message);
      pushToast({
        title: 'Google Sign-In Unavailable',
        description: res.message,
        variant: 'warning',
      });
    }
  };

  const handleResendFromLogin = async () => {
    if (!unconfirmedEmail || resendCooldown > 0) return;
    setResendingLink(true);
    const res = await resendVerificationEmail(unconfirmedEmail);
    setResendingLink(false);
    if (res.ok) {
      setResendCooldown(60);
    }
    pushToast({
      title: res.ok ? 'Fresh Verification Link Sent' : 'Could Not Resend',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  return (
    <AuthShell
      badge="Sign In"
      title="Welcome Back"
      subtitle="Sign in to access your MeritIQ workspace."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormInput
          label="Email"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-text-soft">Password</span>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-text-soft transition hover:text-text-main hover:underline dark:text-zinc-300 dark:hover:text-[#C8FF2E]"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 pr-10 text-sm text-text-main placeholder-text-muted/60 transition focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">
              {errors.password.message}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2.5 text-xs text-text-muted">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-line-subtle/25 bg-bg-inset accent-lime-600 dark:accent-[#C8FF2E]"
            {...register('rememberMe')}
          />
          <span>Keep me signed in</span>
        </label>

        {verifiedBanner && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-lime-600/35 bg-lime-500/10 p-4 text-xs text-lime-900 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="leading-relaxed">{verifiedBanner}</p>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="space-y-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <div>
                <p className="font-semibold">
                  {unconfirmedEmail ? 'Email Verification Pending' : 'Unable to Sign In'}
                </p>
                <p className="mt-1 leading-relaxed">{authError}</p>
              </div>
            </div>

            {unconfirmedEmail && (
              <div className="flex flex-wrap items-center gap-2 border-t border-rose-500/20 pt-3">
                <button
                  type="button"
                  disabled={resendingLink || resendCooldown > 0}
                  onClick={() => void handleResendFromLogin()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-2 text-xs font-semibold text-text-main transition hover:border-lime-600/50 disabled:opacity-55 dark:hover:border-[#C8FF2E]/50"
                >
                  <RefreshCw className={resendingLink ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
                  <span>
                    {resendingLink
                      ? 'Sending...'
                      : resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : 'Resend Verification Link'}
                  </span>
                </button>
                <Link
                  to="/verify-email"
                  state={{ email: unconfirmedEmail }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs font-medium text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  <span>Verification Options</span>
                </Link>
              </div>
            )}
          </div>
        )}

        <MagneticButton
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting || googleLoading}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing In...</span>
            </>
          ) : (
            <span>Login</span>
          )}
        </MagneticButton>

        <div className="relative flex items-center py-0.5">
          <div className="h-px flex-1 bg-line-subtle/15" />
          <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-text-muted">
            or
          </span>
          <div className="h-px flex-1 bg-line-subtle/15" />
        </div>

        <button
          type="button"
          disabled={isSubmitting || googleLoading}
          onClick={() => void handleGoogleSignIn()}
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-line-subtle/20 bg-bg-card px-5 py-3 text-sm font-semibold text-text-main shadow-sm transition hover:border-line-subtle/40 hover:bg-bg-inset disabled:opacity-55"
        >
          {googleLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Connecting to Google...</span>
            </>
          ) : (
            <>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.49 1.16-4.225 1.16-3.24 0-5.98-2.19-6.96-5.13H1.04v3.14C3.05 21.15 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.04 14.02A7.22 7.22 0 0 1 4.66 12c0-.7.12-1.39.38-2.02V6.84H1.04A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.04 5.16l4-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.85 1.04 6.84l4 3.14c.98-2.94 3.72-5.23 6.96-5.23Z"
                />
              </svg>
              <span>Sign in with Google</span>
            </>
          )}
        </button>

        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-text-main">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
              Demo Credentials
            </span>
            <span className="font-mono text-[10.5px] text-text-muted">
              Pass: MeritIQ2026! • Click to fill
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setValue('email', 'applicant@meritiq.demo', { shouldValidate: true });
                setValue('password', 'MeritIQ2026!', { shouldValidate: true });
              }}
              className="rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-2 text-left transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
            >
              <span className="block font-semibold text-text-main">Applicant Demo</span>
              <span className="block truncate font-mono text-[10px] text-text-muted">
                applicant@meritiq.demo
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'company@meritiq.demo', { shouldValidate: true });
                setValue('password', 'MeritIQ2026!', { shouldValidate: true });
              }}
              className="rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-2 text-left transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
            >
              <span className="block font-semibold text-text-main">Company Demo</span>
              <span className="block truncate font-mono text-[10px] text-text-muted">
                company@meritiq.demo
              </span>
            </button>
          </div>
        </div>

        <div className="border-t border-line-subtle/10 pt-4 text-center text-xs text-text-muted">
          New to MeritIQ?{' '}
          <Link
            to="/register/applicant"
            className="font-semibold text-text-main underline decoration-lime-600/70 underline-offset-4 transition hover:text-lime-700 dark:decoration-[#C8FF2E]/70 dark:hover:text-[#C8FF2E]"
          >
            Join as Applicant
          </Link>{' '}
          or{' '}
          <Link
            to="/register/company"
            className="font-semibold text-text-soft transition hover:text-text-main hover:underline"
          >
            Register Company
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};
