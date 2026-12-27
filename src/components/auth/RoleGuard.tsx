import React from 'react';
import { Navigate } from 'react-router-dom';
import { AuthLoading } from '@/components/auth/AuthLoading';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/auth';

interface RoleGuardProps {
  allowedRole: UserRole;
  requireOnboarding?: boolean;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRole,
  requireOnboarding = false,
  children,
}) => {
  const { role, onboardingCompleted, loading } = useAuth();

  if (loading) {
    return <AuthLoading />;
  }

  if (!role) {
    return <Navigate to="/login" replace />;
  }

  if (role !== allowedRole) {
    const correctTarget =
      role === 'applicant'
        ? onboardingCompleted
          ? '/applicant/dashboard'
          : '/applicant/onboarding'
        : onboardingCompleted
          ? '/company/dashboard'
          : '/company/onboarding';

    return <Navigate to={correctTarget} replace />;
  }

  if (requireOnboarding && !onboardingCompleted) {
    return (
      <Navigate
        to={allowedRole === 'applicant' ? '/applicant/onboarding' : '/company/onboarding'}
        replace
      />
    );
  }

  return <>{children}</>;
};
