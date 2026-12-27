import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  evaluatePasswordStrength,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/schemas/authSchema';
import { updateAccountPassword } from '@/services/authService';
import { cn } from '@/utils/cn';

export const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { session, loading: authLoading } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [recoveryDetected, setRecoveryDetected] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const hash = window.location.hash;
    const search = window.location.search;
    if (hash.includes('type=recovery') || search.includes('code=')) {
      setRecoveryDetected(true);
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryDetected(true);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const strength = evaluatePasswordStrength(watch('password') ?? '');

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setErrorMsg(null);
    const res = await updateAccountPassword(values.password);
    if (!res.ok) {
      setErrorMsg(res.message);
      pushToast({ title: 'Reset Failed', description: res.message, variant: 'warning' });
      return;
    }

    setDone(true);
    pushToast({ title: 'Password Updated', description: res.message, variant: 'success' });
  };

  const hasValidRecoverySession = Boolean(session || recoveryDetected);

  return (
    <AuthShell
      badge="Password Reset"
      title="Set New Password"
      subtitle="Choose a new password for your account."
      maxWidthClass="max-w-lg"
    >
      {authLoading ? (
        <div className="flex flex-col items-center py-8 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <p className="mt-3 text-sm text-text-muted">Verifying your recovery link...</p>
        </div>
      ) : done ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-sm font-semibold text-text-main">
            Your password has been updated successfully.
          </p>
          <MagneticButton variant="primary" onClick={() => navigate('/login')}>
            <span>Continue to Login</span>
          </MagneticButton>
        </div>
      ) : !hasValidRecoverySession ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-main">
              Recovery Link Required
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
              Open the link from your email or request a new one below.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <MagneticButton variant="primary" onClick={() => navigate('/forgot-password')}>
              <span>Request Password Reset</span>
            </MagneticButton>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
            >
              Back to Login
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <div>
            <FormInput
              label="New Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min. 8 chars, upper, lower, number"
              error={errors.password?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-text-muted hover:text-text-main"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('password')}
            />
            <div className="mt-2">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strength.score >= bar ? strength.colorClass : 'bg-line-subtle/15'
                    )}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-text-muted">
                Strength: <span className="font-semibold text-text-main">{strength.label}</span>
              </p>
            </div>
          </div>

          <FormInput
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter your new password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
            >
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <p>{errorMsg}</p>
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
                <span>Updating Password...</span>
              </>
            ) : (
              <span>Update Password</span>
            )}
          </MagneticButton>
        </form>
      )}
    </AuthShell>
  );
};
