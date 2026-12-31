import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, Loader2, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { getRememberMePreference } from '@/lib/supabase';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/schemas/authSchema';
import {
  resendVerificationEmail,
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

  const {
    register,
    handleSubmit,
    setValue,
    watch,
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
          disabled={isSubmitting}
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

        <GoogleAuthButton
          label="Sign in with Google"
          rememberMe={watch('rememberMe') ?? true}
          disabled={isSubmitting}
          onError={(msg) => {
            setUnconfirmedEmail(null);
            setAuthError(msg);
          }}
        />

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
