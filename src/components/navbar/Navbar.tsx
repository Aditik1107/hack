import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MeritIQLogo } from '@/components/ui/MeritIQLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

interface NavbarProps {
  onOpenRoleModal: () => void;
}

interface NavItem {
  id: string;
  label: string;
  path: string;
  sectionId?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', path: '/', sectionId: 'hero' },
  { id: 'how-it-works', label: 'How It Works', path: '/how-it-works', sectionId: 'ecosystem' },
  { id: 'applicants', label: 'Applicants', path: '/', sectionId: 'for-applicants' },
  { id: 'companies', label: 'Companies', path: '/', sectionId: 'for-companies' },
  { id: 'about', label: 'About', path: '/about', sectionId: 'about' },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenRoleModal }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();
  const { isAuthenticated, role, onboardingCompleted, signOut } = useAuth();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState('home');
  const [echoPulse, setEchoPulse] = useState<{ id: string; key: number } | null>(null);

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollLockUntilRef = useRef<number>(0);
  const pillReadyRef = useRef<boolean>(false);
  const [pillStyle, setPillStyle] = useState<{
    left: number;
    width: number;
    opacity: number;
    animated: boolean;
  }>({ left: 0, width: 0, opacity: 0, animated: false });

  const syncPillPosition = useCallback(
    (id: string, animate: boolean) => {
      if (!id) {
        pillReadyRef.current = false;
        setPillStyle((prev) => ({ ...prev, opacity: 0, animated: false }));
        return;
      }
      const btn = itemRefs.current[id];
      if (!btn) {
        pillReadyRef.current = false;
        setPillStyle((prev) => ({ ...prev, opacity: 0, animated: false }));
        return;
      }
      const nextLeft = btn.offsetLeft;
      const nextWidth = btn.offsetWidth;
      setPillStyle({
        left: nextLeft,
        width: nextWidth,
        opacity: 1,
        animated: animate && !reducedMotion,
      });
      pillReadyRef.current = true;
    },
    [reducedMotion]
  );

  useLayoutEffect(() => {
    syncPillPosition(activeId, pillReadyRef.current);
  }, [activeId, syncPillPosition]);

  useEffect(() => {
    const container = navContainerRef.current;
    if (!container) return;

    const handleResize = () => syncPillPosition(activeId, false);
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener('resize', handleResize);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(handleResize);
    }

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [activeId, syncPillPosition]);

  const dashboardPath =
    role === 'company'
      ? onboardingCompleted
        ? '/company/dashboard'
        : '/company/onboarding'
      : onboardingCompleted
        ? '/applicant/dashboard'
        : '/applicant/onboarding';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (location.pathname === '/how-it-works') {
      setActiveId('how-it-works');
      return;
    }
    if (location.pathname === '/about') {
      setActiveId('about');
      return;
    }
    if (location.pathname !== '/') {
      setActiveId('');
      return;
    }

    const sectionMapping: Array<{ sectionId: string; navId: string }> = [
      { sectionId: 'hero', navId: 'home' },
      { sectionId: 'ecosystem', navId: 'how-it-works' },
      { sectionId: 'for-applicants', navId: 'applicants' },
      { sectionId: 'for-companies', navId: 'companies' },
      { sectionId: 'about', navId: 'about' },
    ];

    const hashId = location.hash.replace(/^#/, '');
    const hashMatch = hashId ? sectionMapping.find((s) => s.sectionId === hashId) : undefined;
    if (hashMatch) {
      scrollLockUntilRef.current = performance.now() + 950;
      setActiveId(hashMatch.navId);
    }

    let rafId = 0;
    const handleScrollSpy = () => {
      if (performance.now() < scrollLockUntilRef.current) return;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (performance.now() < scrollLockUntilRef.current) return;
        const nearBottom =
          window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
        if (nearBottom) {
          setActiveId((prev) => (prev === 'about' ? prev : 'about'));
          return;
        }
        const scrollMarker = window.scrollY + Math.min(220, window.innerHeight * 0.28);
        let current = 'home';
        for (const item of sectionMapping) {
          const el = document.getElementById(item.sectionId);
          if (!el) continue;
          const docTop = el.getBoundingClientRect().top + window.scrollY;
          if (docTop <= scrollMarker) {
            current = item.navId;
          }
        }
        setActiveId((prev) => (prev === current ? prev : current));
      });
    };

    const releaseScrollLock = () => {
      scrollLockUntilRef.current = 0;
    };

    handleScrollSpy();
    window.addEventListener('scroll', handleScrollSpy, { passive: true });
    window.addEventListener('wheel', releaseScrollLock, { passive: true });
    window.addEventListener('touchstart', releaseScrollLock, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScrollSpy);
      window.removeEventListener('wheel', releaseScrollLock);
      window.removeEventListener('touchstart', releaseScrollLock);
    };
  }, [location.pathname, location.hash]);

  const handleNavClick = (item: NavItem) => {
    setMobileOpen(false);
    setActiveId(item.id);
    if (!reducedMotion) {
      setEchoPulse((prev) => ({ id: item.id, key: (prev?.key ?? 0) + 1 }));
    }

    if (item.id === 'home') {
      if (location.pathname === '/') {
        scrollLockUntilRef.current = performance.now() + 1050;
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      } else {
        navigate('/');
      }
      return;
    }

    if (location.pathname === '/' && item.sectionId) {
      const target = document.getElementById(item.sectionId);
      if (target) {
        scrollLockUntilRef.current = performance.now() + 1050;
        const offset = 76;
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }
    }

    if (item.path !== '/') {
      navigate(item.path);
    } else if (item.sectionId) {
      navigate(`/#${item.sectionId}`);
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-5xl flex-col items-center">
        {/* Glassified Floating Pill Bar */}
        <nav
          aria-label="Primary navigation"
          className={cn(
            'glass-nav-bar relative z-10 flex w-full items-center justify-between rounded-full px-4 py-2.5 transition-[box-shadow,border-color,background-color] duration-300 sm:px-5',
            scrolled && 'shadow-glass'
          )}
        >
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="rounded-full pl-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E]"
            aria-label="MeritIQ Home"
          >
            <MeritIQLogo size="sm" />
          </Link>

          {/* Center: Desktop glass links with silky GPU-accelerated sliding bubble */}
          <div
            ref={navContainerRef}
            className="relative hidden items-center gap-1 lg:flex"
          >
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                width: `${pillStyle.width}px`,
                opacity: pillStyle.opacity,
                transition: pillStyle.animated
                  ? 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), width 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease'
                  : 'opacity 220ms ease',
              }}
              className="glass-nav-pill pointer-events-none absolute inset-y-0 left-0 rounded-full will-change-[transform,width]"
            >
              <span className="absolute bottom-[3px] left-1/2 h-[2.5px] w-4 -translate-x-1/2 rounded-full bg-lime-600 shadow-[0_0_8px_rgba(101,163,13,0.65)] dark:bg-[#C8FF2E] dark:shadow-[0_0_10px_#C8FF2E]" />
            </span>

            {NAV_ITEMS.map((item) => {
              const isActive = activeId === item.id;
              const isEchoing = echoPulse?.id === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className={cn(
                    'relative z-10 whitespace-nowrap rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-colors duration-300',
                    isActive
                      ? 'text-text-main'
                      : 'text-text-muted hover:text-text-main'
                  )}
                >
                  {isEchoing && echoPulse && !reducedMotion && (
                    <>
                      <motion.span
                        key={`echo-inner-${echoPulse.key}`}
                        aria-hidden="true"
                        initial={{ opacity: 0.9, scale: 0.88 }}
                        animate={{ opacity: 0, scale: 1.42 }}
                        transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1] }}
                        className="pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-lime-600/90 shadow-[0_0_14px_rgba(101,163,13,0.45)] dark:border-[#C8FF2E]/90 dark:shadow-[0_0_18px_rgba(200,255,46,0.55)]"
                      />
                      <motion.span
                        key={`echo-outer-${echoPulse.key}`}
                        aria-hidden="true"
                        initial={{ opacity: 0.55, scale: 0.94 }}
                        animate={{ opacity: 0, scale: 1.66 }}
                        transition={{ duration: 0.74, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                        className="pointer-events-none absolute inset-0 rounded-full border border-zinc-400/70 dark:border-zinc-200/55"
                      />
                    </>
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Theme Toggle & Auth Actions */}
          <div className="hidden items-center gap-2 lg:flex">
            <ThemeToggle />
            {isAuthenticated && role ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(dashboardPath)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition hover:ring-2 hover:ring-[#C8FF2E]/70 dark:bg-[#F3F4F6] dark:text-[#090A0B]"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOut().then(() => navigate('/login'))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle/15 px-3 py-2 text-xs font-medium text-text-muted transition hover:border-rose-500/40 hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-text-muted transition hover:text-text-main"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={onOpenRoleModal}
                  className="glass-btn-primary rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow-lime hover:ring-1 hover:ring-[#C8FF2E]"
                >
                  Get Started
                </button>
              </>
            )}
          </div>

          {/* Mobile controls */}
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line-subtle/15 bg-bg-card/80 text-text-main transition hover:border-[#C8FF2E]/60"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Drawer (drag up to close) */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-navigation-drawer"
              initial={reducedMotion ? undefined : { opacity: 0, y: -12, scale: 0.98 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              drag="y"
              dragDirectionLock
              dragConstraints={{ top: -240, bottom: 0 }}
              dragElastic={{ top: 0.16, bottom: 0.04 }}
              onDragEnd={(_, info) => {
                if (info.offset.y < -55 || info.velocity.y < -260) {
                  setMobileOpen(false);
                }
              }}
              className="glass-nav-bar mt-2 w-full overflow-hidden rounded-3xl p-4 lg:hidden"
            >
              <div className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => {
                  const isActive = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left text-sm font-medium transition',
                        isActive
                          ? 'border border-line-subtle/20 bg-line-subtle/10 text-text-main'
                          : 'text-text-muted hover:bg-line-subtle/5 hover:text-text-main'
                      )}
                    >
                      <span>{item.label}</span>
                      {isActive && (
                        <span className="h-2 w-2 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line-subtle/10 pt-4">
                {isAuthenticated && role ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        navigate(dashboardPath);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white dark:bg-[#F3F4F6] dark:text-[#090A0B]"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      <span>Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void signOut().then(() => navigate('/login'));
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-500 dark:text-rose-400"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-center rounded-full border border-line-subtle/15 bg-bg-card/70 px-4 py-2.5 text-sm font-medium text-text-main"
                    >
                      Sign In
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenRoleModal();
                      }}
                      className="lime-bubble-top flex items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold"
                    >
                      Get Started
                    </button>
                  </>
                )}
              </div>

              {/* Subtle bottom drag handle */}
              <div className="mt-3 flex justify-center">
                <span className="h-1 w-10 rounded-full bg-zinc-400/45 dark:bg-zinc-500/55" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
