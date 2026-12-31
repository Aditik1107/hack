import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown, Home, LogOut, Settings, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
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
  avatarUrl?: string;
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
  avatarUrl,
}: DashboardTopNavProps<T>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <header className="pointer-events-none sticky top-0 z-40 px-4 pt-4 pb-2 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
        {/* Left Corner: Glassified Home Icon Button */}
        <div className="pointer-events-auto flex shrink-0 items-center justify-start sm:min-w-[104px]">
          <Link
            to="/"
            aria-label="Go to Home page"
            title="Go to Home page"
            className={cn(
              'glass-nav-bar inline-flex h-10 w-10 items-center justify-center rounded-full text-text-main transition duration-300 hover:border-lime-600/60 hover:text-lime-700 dark:hover:border-[#C8FF2E]/60 dark:hover:text-[#C8FF2E]',
              scrolled && 'shadow-glass'
            )}
          >
            <Home className="h-4 w-4" />
          </Link>
        </div>

        {/* Middle: Centered Monochrome Liquid-Glass Navigation Bar */}
        <div className="pointer-events-auto flex min-w-0 flex-1 justify-center">
          <nav
            aria-label={ariaLabel}
            className={cn(
              'glass-nav-bar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5 transition-[box-shadow,border-color,background-color] duration-300 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
              scrolled && 'shadow-glass'
            )}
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
                    'relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition-all duration-200',
                    active
                      ? 'glass-nav-pill text-text-main font-semibold'
                      : 'text-text-muted hover:bg-line-subtle/10 hover:text-text-main'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-[3px] left-1/2 h-[2.5px] w-4 -translate-x-1/2 rounded-full bg-lime-600 shadow-[0_0_8px_rgba(101,163,13,0.65)] dark:bg-[#C8FF2E] dark:shadow-[0_0_10px_#C8FF2E]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Corner: Glassified Theme Toggle + Profile Symbol with Logout */}
        <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-2 sm:min-w-[104px]">
          <ThemeToggle />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account profile and logout menu"
              className={cn(
                'glass-nav-bar inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-text-main transition duration-300 hover:border-lime-600/60 dark:hover:border-[#C8FF2E]/60',
                scrolled && 'shadow-glass'
              )}
            >
              <ProfileAvatar
                src={avatarUrl}
                alt={`${displayName} logo`}
                fallbackIcon={ProfileIcon}
                className="h-6 w-6 rounded-full"
                iconClassName="h-3.5 w-3.5"
              />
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
                <div className="flex items-center gap-2.5 border-b border-line-subtle/10 px-3 py-2.5">
                  <ProfileAvatar
                    src={avatarUrl}
                    alt={`${displayName} logo`}
                    fallbackIcon={ProfileIcon}
                    className="h-8 w-8 rounded-full"
                    iconClassName="h-4 w-4"
                  />
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                      {workspaceLabel}
                    </p>
                    <p className="mt-0.5 truncate font-display text-sm font-bold text-text-main">
                      {displayName}
                    </p>
                  </div>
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
                    <ProfileIcon className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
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
                    <Settings className="h-3.5 w-3.5 text-text-muted" />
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
