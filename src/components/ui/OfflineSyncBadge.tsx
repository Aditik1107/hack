import React from 'react';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { cn } from '@/utils/cn';

interface OfflineSyncBadgeProps {
  online: boolean;
  savedOffline: boolean;
  pendingSync: boolean;
  lastSavedAt?: string | null;
  onRetrySync?: () => void;
  retrying?: boolean;
  className?: string;
}

export const OfflineSyncBadge: React.FC<OfflineSyncBadgeProps> = ({
  online,
  savedOffline,
  pendingSync,
  lastSavedAt,
  onRetrySync,
  retrying = false,
  className,
}) => {
  const timeLabel = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  if (online && !pendingSync && !savedOffline) {
    return null;
  }

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold',
          !online || pendingSync
            ? 'border-amber-500/45 bg-amber-500/10 text-amber-600 dark:text-amber-300'
            : 'border-line-subtle/20 bg-bg-card/80 text-text-muted'
        )}
      >
        {!online ? (
          <CloudOff className="h-3 w-3" />
        ) : (
          <Wifi className="h-3 w-3 text-lime-700 dark:text-[#C8FF2E]" />
        )}
        <span>
          {!online
            ? 'Saved Offline'
            : pendingSync
              ? 'Saved Offline • Pending Sync'
              : `Synced${timeLabel ? ` ${timeLabel}` : ''}`}
        </span>
      </span>

      {(pendingSync || !online) && onRetrySync && (
        <button
          type="button"
          onClick={onRetrySync}
          disabled={retrying}
          className="inline-flex items-center gap-1 rounded-full border border-lime-600/45 bg-lime-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-lime-700 transition hover:bg-lime-500/20 disabled:opacity-50 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E]"
        >
          <RefreshCw className={cn('h-2.5 w-2.5', retrying && 'animate-spin')} />
          <span>Retry Sync</span>
        </button>
      )}
    </div>
  );
};
