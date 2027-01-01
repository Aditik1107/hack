import { useEffect, useRef, useState } from 'react';
import { Bell, Check, Clock, FileCheck2, Send } from 'lucide-react';
import type { AppNotification } from '@/types/application';

interface NotificationBellProps {
  notifications: AppNotification[];
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  onSelectNotification?: (notification: AppNotification) => void;
}

export function NotificationBell({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const renderIcon = (type: AppNotification['type']) => {
    if (type === 'deadline_reminder') return <Clock className="h-4 w-4 text-amber-400" />;
    if (type === 'assignment_submitted') return <FileCheck2 className="h-4 w-4 text-emerald-400" />;
    if (type === 'status_changed') return <Check className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />;
    return <Send className="h-4 w-4 text-text-main" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="In-app notifications"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-card text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-zinc-950 px-1 text-[10px] font-bold text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="glass-panel absolute left-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line-subtle/20 shadow-2xl sm:left-auto sm:right-0 sm:w-96">
          <div className="flex items-center justify-between border-b border-line-subtle/10 px-4 py-3">
            <p className="font-display text-sm font-bold text-text-main">Notifications</p>
            {unreadCount > 0 && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
              >
                <Check className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-line-subtle/10 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-muted">
                No notifications yet. Application confirmations, assignment alerts, and status updates appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read && !n.id.startsWith('deadline-') && onMarkRead) {
                      onMarkRead(n.id);
                    }
                    onSelectNotification?.(n);
                    setOpen(false);
                  }}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-bg-inset/70 ${
                    n.is_read ? 'opacity-70' : 'bg-lime-500/5 dark:bg-[#C8FF2E]/5'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">{renderIcon(n.type)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-text-main">{n.title}</p>
                      {!n.is_read && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                      {n.message}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-text-muted">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
