import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown, Home, LogOut, Settings, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { cn } from '@/utils/cn';

export interface DashboardNavItem<T extends string = string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardTopNavProps<T extends string> {
  items: Array<DashboardNavItem<T>>;
  activeTab: T;
  onSelectTab: (tab: T) => void;
  onLogout: () => void;
  displayName: string;
  workspaceLabel: string;
  accountType: 'applicant' | 'company';
  profileTabId: T;
  settingsTabId: T;
  ariaLabel: string;
}

export function DashboardTopNav<T extends string>({
  items,
  activeTab,
  onSelectTab,
  onLogout,
  displayName,
  workspaceLabel,
  accountType,
  profileTabId,
  settingsTabId,
  ariaLabel,
}: DashboardTopNavProps<T>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const ProfileIcon = accountType === 'company' ? Building2 : User;

  return (
    <header className="sticky top-0 z-40 border-b border-line-subtle/15 bg-bg-primary/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Left Corner: Direct Home Icon Button */}
        <div className="flex shrink-0 items-center justify-start sm:min-w-[104px]">
          <Link
            to="/"
            aria-label="Go to Home page"
            title="Go to Home page"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-card text-text-main shadow-sm transition hover:border-[#7C5CFF]/60 hover:text-[#7C5CFF] dark:hover:border-[#C8FF2E]/60 dark:hover:text-[#C8FF2E]"
          >
            <Home className="h-4 w-4" />
          </Link>
        </div>

        {/* Middle: Centered Workspace Section Navigation Bar */}
        <div className="flex min-w-0 flex-1 justify-center">
          <nav
            aria-label={ariaLabel}
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-line-subtle/15 bg-bg-card/75 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition',
                    active
                      ? 'bg-gradient-to-r from-[#7C5CFF] to-[#00D4FF] text-white shadow-glow-purple'
                      : 'text-text-muted hover:bg-line-subtle/10 hover:text-text-main'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Corner: Light/Dark Mode Toggle + Profile Symbol with Logout */}
        <div className="flex shrink-0 items-center justify-end gap-2 sm:min-w-[104px]">
          <ThemeToggle />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account profile and logout menu"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line-subtle/20 bg-bg-card px-2.5 text-text-main shadow-sm transition hover:border-[#7C5CFF]/60 dark:hover:border-[#C8FF2E]/60"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#7C5CFF] to-[#00D4FF] text-white">
                <ProfileIcon className="h-3.5 w-3.5" />
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 text-text-muted transition-transform',
                  menuOpen && 'rotate-180'
                )}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="glass-panel absolute right-0 mt-2 w-60 rounded-2xl border border-line-subtle/20 bg-bg-card/95 p-2 shadow-2xl backdrop-blur-xl"
              >
                <div className="border-b border-line-subtle/10 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-sky-600 dark:text-[#00D4FF]">
                    {workspaceLabel}
                  </p>
                  <p className="mt-0.5 truncate font-display text-sm font-bold text-text-main">
                    {displayName}
                  </p>
                </div>

                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onSelectTab(profileTabId);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-text-main transition hover:bg-line-subtle/10"
                  >
                    <ProfileIcon className="h-3.5 w-3.5 text-[#00D4FF]" />
                    <span>{accountType === 'company' ? 'Company Profile' : 'My Profile'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onSelectTab(settingsTabId);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-text-main transition hover:bg-line-subtle/10"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#7C5CFF]" />
                    <span>Settings</span>
                  </button>

                  <div className="my-1 border-t border-line-subtle/10" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-500 transition hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
