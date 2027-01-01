import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthLoading } from '@/components/auth/AuthLoading';
import { useAuth } from '@/hooks/useAuth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerifiedEmail?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireVerifiedEmail = true,
}) => {
  const { isAuthenticated, isEmailVerified, loading, accountError, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (requireVerifiedEmail && !isEmailVerified) {
    return <Navigate to="/verify-email" replace state={{ from: location.pathname }} />;
  }

  if (accountError) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 pt-28 pb-16">
        <div className="glass-panel gradient-border-box max-w-md rounded-3xl p-7 text-center shadow-glass">
          <h1 className="font-display text-xl font-bold text-text-main">
            Account Provisioning Incomplete
          </h1>
          <p className="mt-2 text-sm text-text-muted">{accountError}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-6 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-[#C8FF2E] transition hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
          >
            Sign Out &amp; Return to Login
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
