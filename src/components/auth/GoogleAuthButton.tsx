import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { signInWithGoogle } from '@/services/authService';
import type { UserRole } from '@/types/auth';
import { cn } from '@/utils/cn';

interface GoogleAuthButtonProps {
  label?: string;
  intendedRole?: UserRole;
  rememberMe?: boolean;
  disabled?: boolean;
  onError?: (message: string) => void;
  className?: string;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  label = 'Continue with Google',
  intendedRole,
  rememberMe = true,
  disabled = false,
  onError,
  className,
}) => {
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    const res = await signInWithGoogle({ rememberMe, intendedRole });
    if (!res.ok) {
      setLoading(false);
      onError?.(res.message);
      pushToast({
        title: 'Google Sign-In Unavailable',
        description: res.message,
        variant: 'warning',
      });
    }
  };

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={() => void handleClick()}
      className={cn(
        'inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-line-subtle/20 bg-bg-card px-5 py-3 text-sm font-semibold text-text-main shadow-sm transition hover:border-lime-600/50 hover:bg-bg-inset disabled:opacity-55 dark:hover:border-[#C8FF2E]/50',
        className
      )}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Connecting to Google...</span>
        </>
      ) : (
        <>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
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
          <span>{label}</span>
        </>
      )}
    </button>
  );
};
