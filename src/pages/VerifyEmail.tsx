import React from 'react';
import { useLocation } from 'react-router-dom';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { AuthShell } from '@/features/auth/AuthShell';
import type { UserRole } from '@/types/auth';

export const VerifyEmail: React.FC = () => {
  const location = useLocation();
  const state = location.state as {
    email?: string;
    role?: UserRole;
    message?: string;
  } | null;

  return (
    <AuthShell
      badge="Verify Email"
      title="Confirm Your Email"
      subtitle="Verify your email to connect and unlock your MeritIQ workspace."
      maxWidthClass="max-w-lg"
    >
      <EmailVerificationPanel
        initialEmail={state?.email}
        role={state?.role}
        headlineMessage={state?.message}
        showSignOutOption
      />
    </AuthShell>
  );
};
