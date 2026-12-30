import React, { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface ProfileAvatarProps {
  src?: string | null;
  alt: string;
  fallbackIcon?: React.ComponentType<{ className?: string }>;
  className?: string;
  iconClassName?: string;
}

/**
 * Displays a profile/company logo image with automatic fallback to an icon
 * whenever no URL is configured or the remote image fails to load.
 */
export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  alt,
  fallbackIcon: FallbackIcon = Building2,
  className = 'h-10 w-10 rounded-full',
  iconClassName = 'h-4 w-4',
}) => {
  const [failed, setFailed] = useState(false);
  const trimmed = (src ?? '').trim();

  useEffect(() => {
    setFailed(false);
  }, [trimmed]);

  if (trimmed && !failed) {
    return (
      <img
        src={trimmed}
        alt={alt}
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 border border-line-subtle/15 bg-white/90 object-cover shadow-sm dark:bg-zinc-900/90',
          className
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#7C5CFF] to-[#00D4FF] text-white',
        className
      )}
    >
      <FallbackIcon className={iconClassName} />
    </span>
  );
};
