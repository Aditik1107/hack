import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { useToast } from '@/components/ui/ToastProvider';
import { AuthShell } from '@/features/auth/AuthShell';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/schemas/authSchema';
import { sendPasswordResetEmail } from '@/services/authService';

export const ForgotPassword: React.FC = () => {
  const { pushToast } = useToast();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    const res = await sendPasswordResetEmail(values.email);
    setStatus({ ok: res.ok, message: res.message });
    pushToast({
      title: res.ok ? 'Reset Link Sent' : 'Reset Request Failed',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  return (
    <AuthShell
      badge="Password Reset"
      title="Forgot Password?"
      subtitle="Enter your email to receive a reset link."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormInput
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        {status && (
          <div
            role="status"
            className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
              status.ok
                ? 'border-lime-600/35 bg-lime-500/10 text-lime-900 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-200'
            }`}
          >
            {status.ok ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <p className="leading-relaxed">{status.message}</p>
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
              <span>Sending Reset Link...</span>
            </>
          ) : (
            <span>Send Password Reset Link</span>
          )}
        </MagneticButton>

        <div className="pt-2 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-soft transition hover:text-text-main hover:underline dark:text-zinc-300 dark:hover:text-[#C8FF2E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Login</span>
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};
