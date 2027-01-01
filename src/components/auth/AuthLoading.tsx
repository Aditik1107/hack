import React from 'react';
import { MeritIQLogo } from '@/components/ui/MeritIQLogo';

interface AuthLoadingProps {
  message?: string;
}

export const AuthLoading: React.FC<AuthLoadingProps> = ({
  message = 'Restoring your MeritIQ session...',
}) => {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-4 py-24">
      <div className="glass-panel gradient-border-box flex w-full max-w-md flex-col items-center rounded-3xl p-8 text-center shadow-glass">
        <MeritIQLogo size="lg" />
        <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-line-subtle/15">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-zinc-500 via-lime-600 to-[#C8FF2E] dark:from-zinc-300 dark:to-[#C8FF2E]" />
        </div>
        <p className="mt-4 text-sm font-medium text-text-main">{message}</p>
        <p className="mt-1 text-xs text-text-muted">Verifying permissions &amp; profile access</p>
      </div>
    </div>
  );
};
