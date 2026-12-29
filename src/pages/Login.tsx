import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { getRememberMePreference } from '@/lib/supabase';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/schemas/authSchema';
import { signInWithPassword } from '@/services/authService';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const { isAuthenticated, isEmailVerified, role, onboardingCompleted, loading, refreshAccount } =
    useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: getRememberMePreference(),
    },
  });

  // Auto-fill if redirected from Demo Credentials modal
  useEffect(() => {
    const demoRole = (location.state as { demoRole?: 'applicant' | 'company' } | null)?.demoRole;
    if (demoRole === 'applicant') {
      setValue('email', 'applicant@meritiq.demo', { shouldValidate: true });
      setValue('password', 'MeritIQ2026!', { shouldValidate: true });
    } else if (demoRole === 'company') {
      setValue('email', 'company@meritiq.demo', { shouldValidate: true });
      setValue('password', 'MeritIQ2026!', { shouldValidate: true });
    }
  }, [location.state, setValue]);

  // Automatically route authenticated users to their role-specific destination
  useEffect(() => {
    if (loading || !isAuthenticated) return;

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
    const res = await signInWithPassword(values.email, values.password, values.rememberMe ?? true);

    if (!res.ok) {
      setAuthError(res.message);
      pushToast({ title: 'Login Failed', description: res.message, variant: 'warning' });
      return;
    }

    await refreshAccount();
    pushToast({
      title: 'Welcome back to MeritIQ',
      description: 'Restoring your role workspace...',
      variant: 'success',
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

        {authError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <p className="font-semibold">Unable to Sign In</p>
              <p className="mt-1">{authError}</p>
            </div>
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
