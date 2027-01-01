import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Settings,
  User,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MeritIQLogo } from '@/components/ui/MeritIQLogo';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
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
  const reducedMotion = useReducedMotionPreference();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    scrollLeft: number;
    didDrag: boolean;
  }>({ isDown: false, startX: 0, scrollLeft: 0, didDrag: false });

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

  // Lock body scroll & close drawer on ESC or resize to desktop
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setDrawerOpen(false);
    };

    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleResize);
    };
  }, [drawerOpen]);

  // Left-edge swipe-right gesture on mobile/tablet to drag open the 3-line drawer
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    const onTouchStart = (e: TouchEvent) => {
      if (drawerOpen || window.innerWidth >= 1024 || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (touch.clientX <= 30) {
        startX = touch.clientX;
        startY = touch.clientY;
        tracking = true;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 14) {
        tracking = false;
        return;
      }
      if (dx > 42 && dx > Math.abs(dy) * 1.35) {
        tracking = false;
        setDrawerOpen(true);
      }
    };

    const onTouchEnd = () => {
      tracking = false;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [drawerOpen]);

  const handleDrawerDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -280) {
      setDrawerOpen(false);
    }
  };

  // Smooth horizontal drag-to-scroll on desktop pill bar when tabs overflow
  const handleDesktopNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !desktopNavRef.current) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      scrollLeft: desktopNavRef.current.scrollLeft,
      didDrag: false,
    };
  };

  const handleDesktopNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state.isDown || !desktopNavRef.current) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 6) {
      state.didDrag = true;
      desktopNavRef.current.scrollLeft = state.scrollLeft - dx;
    }
  };

  const handleDesktopNavPointerUp = () => {
    dragStateRef.current.isDown = false;
    window.setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 40);
  };

  const ProfileIcon = accountType === 'company' ? Building2 : User;
  const activeItem = items.find((item) => item.id === activeTab) ?? items[0];
  const ActiveItemIcon = activeItem?.icon;

  return (
    <>
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 pb-2 sm:px-6 sm:pt-4 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-3">
          {/* Left Corner: Mobile 3-Line Menu + Active Section Pill | Desktop Home Icon */}
          <div className="pointer-events-auto flex min-w-0 flex-1 items-center justify-start gap-2 lg:flex-none lg:min-w-[104px]">
            {/* Mobile/Tablet 3-Line Drawer Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open workspace navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="workspace-mobile-drawer"
              className={cn(
                'glass-nav-bar inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-main transition duration-300 hover:border-lime-600/60 hover:text-lime-700 dark:hover:border-[#C8FF2E]/60 dark:hover:text-[#C8FF2E] lg:hidden',
                scrolled && 'shadow-glass'
              )}
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Mobile/Tablet Current Section Readout (tap to open drawer too) */}
            {activeItem && ActiveItemIcon && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={cn(
                  'glass-nav-bar inline-flex min-w-0 max-w-[220px] items-center gap-2 rounded-full px-3.5 py-2 text-left text-xs font-semibold text-text-main transition duration-300 hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 sm:max-w-[280px] lg:hidden',
                  scrolled && 'shadow-glass'
                )}
              >
                <ActiveItemIcon className="h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                <span className="truncate">{activeItem.label}</span>
                <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-text-muted" />
              </button>
            )}

            {/* Desktop Home Icon Button */}
            <Link
              to="/"
              aria-label="Go to Home page"
              title="Go to Home page"
              className={cn(
                'glass-nav-bar hidden h-10 w-10 items-center justify-center rounded-full text-text-main transition duration-300 hover:border-lime-600/60 hover:text-lime-700 dark:hover:border-[#C8FF2E]/60 dark:hover:text-[#C8FF2E] lg:inline-flex',
                scrolled && 'shadow-glass'
              )}
            >
              <Home className="h-4 w-4" />
            </Link>
          </div>

          {/* Middle (Desktop Only): Centered Monochrome Liquid-Glass Draggable Navigation Bar */}
          <div className="pointer-events-auto hidden min-w-0 flex-1 justify-center lg:flex">
            <nav
              ref={desktopNavRef}
              aria-label={ariaLabel}
              onPointerDown={handleDesktopNavPointerDown}
              onPointerMove={handleDesktopNavPointerMove}
              onPointerUp={handleDesktopNavPointerUp}
              onPointerLeave={handleDesktopNavPointerUp}
              className={cn(
                'glass-nav-bar inline-flex max-w-full cursor-grab items-center gap-1 overflow-x-auto rounded-full p-1.5 select-none active:cursor-grabbing transition-[box-shadow,border-color,background-color] duration-300 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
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
                    onClick={() => {
                      if (dragStateRef.current.didDrag) return;
                      onSelectTab(item.id);
                    }}
                    className={cn(
                      'relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition-all duration-200',
                      active
                        ? 'glass-nav-pill font-semibold text-text-main'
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
          <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-2 lg:min-w-[104px]">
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

      {/* Subtle Left-Edge Drag Pull Indicator on Mobile/Tablet */}
      {!drawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Drag or tap to open workspace menu"
          className="fixed left-0 top-1/2 z-30 flex h-16 w-4 -translate-y-1/2 items-center justify-start rounded-r-full bg-transparent focus:outline-none lg:hidden"
        >
          <span className="h-10 w-1 rounded-r-full bg-zinc-400/55 shadow-[0_0_10px_rgba(200,255,46,0.28)] transition-all hover:w-1.5 hover:bg-lime-600 dark:bg-zinc-500/60 dark:hover:bg-[#C8FF2E]" />
        </button>
      )}

      {/* Draggable Mobile/Tablet Slide-Out Drawer (Portal at z-[100]) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {drawerOpen && (
              <div
                id="workspace-mobile-drawer"
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
                className="fixed inset-0 z-[100] lg:hidden"
              >
                {/* Frosted Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
                  onClick={() => setDrawerOpen(false)}
                  className="absolute inset-0 bg-black/55 backdrop-blur-sm"
                />

                {/* Draggable Slide-Out Panel */}
                <motion.aside
                  initial={reducedMotion ? { x: 0 } : { x: -320 }}
                  animate={{ x: 0 }}
                  exit={reducedMotion ? { x: -320 } : { x: -330 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 360, damping: 34 }
                  }
                  drag="x"
                  dragDirectionLock
                  dragConstraints={{ left: -340, right: 0 }}
                  dragElastic={{ left: 0.14, right: 0.03 }}
                  onDragEnd={handleDrawerDragEnd}
                  className="glass-surface relative flex h-full w-[82vw] max-w-[310px] flex-col border-r border-line-subtle/20 shadow-2xl touch-pan-y"
                >
                  {/* Tactile Right-Edge Drag Grip */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <span className="block h-12 w-1 rounded-full bg-zinc-400/45 dark:bg-zinc-500/55" />
                  </div>

                  {/* Drawer Header */}
                  <div className="flex items-center justify-between border-b border-line-subtle/15 px-4 pt-4 pb-3">
                    <Link
                      to="/"
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E]"
                      aria-label="MeritIQ Home"
                    >
                      <MeritIQLogo size="sm" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Close workspace navigation"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line-subtle/15 bg-bg-inset/80 text-text-muted transition hover:border-lime-600/50 hover:text-text-main dark:hover:border-[#C8FF2E]/50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Workspace Identity Banner */}
                  <div className="border-b border-line-subtle/10 px-4 py-3">
                    <div className="flex items-center gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-2.5">
                      <ProfileAvatar
                        src={avatarUrl}
                        alt={`${displayName} avatar`}
                        fallbackIcon={ProfileIcon}
                        className="h-9 w-9 rounded-full"
                        iconClassName="h-4 w-4"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                          {workspaceLabel}
                        </p>
                        <p className="truncate font-display text-sm font-bold text-text-main">
                          {displayName}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Scrollable Workspace Sections */}
                  <nav
                    aria-label={ariaLabel}
                    className="flex-1 space-y-1 overflow-y-auto px-3 py-3 pr-4"
                  >
                    {items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            setDrawerOpen(false);
                          }}
                          className={cn(
                            'relative flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150',
                            active
                              ? 'border border-lime-600/40 bg-lime-500/12 font-semibold text-text-main shadow-sm dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10'
                              : 'border border-transparent text-text-muted hover:bg-line-subtle/10 hover:text-text-main'
                          )}
                        >
                          {active && (
                            <span className="absolute left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-lime-600 shadow-[0_0_8px_rgba(101,163,13,0.6)] dark:bg-[#C8FF2E] dark:shadow-[0_0_10px_#C8FF2E]" />
                          )}
                          <span
                            className={cn(
                              'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition',
                              active
                                ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                                : 'bg-bg-inset text-text-muted'
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {/* Drawer Footer: Home + Logout + Swipe Hint */}
                  <div className="border-t border-line-subtle/15 px-3 pt-3 pb-4">
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to="/"
                        onClick={() => setDrawerOpen(false)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3 py-2.5 text-xs font-semibold text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                      >
                        <Home className="h-3.5 w-3.5" />
                        <span>Home</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          onLogout();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Logout</span>
                      </button>
                    </div>
                    <p className="mt-2.5 text-center font-mono text-[10px] text-text-muted">
                      Swipe left to close drawer
                    </p>
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
