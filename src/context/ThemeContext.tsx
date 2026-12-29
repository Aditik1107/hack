import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export type ThemeMode = 'dark' | 'light';

export interface ThemeWipeOrigin {
  x: number;
  y: number;
}

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode, origin?: ThemeWipeOrigin) => void;
  toggleTheme: (origin?: ThemeWipeOrigin) => void;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'meritiq-theme';

function syncDocumentTheme(mode: ThemeMode) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(mode);
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', mode === 'dark' ? '#07080A' : '#F5F6F9');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [fallbackWipe, setFallbackWipe] = useState<{
    key: number;
    x: number;
    y: number;
    size: number;
    toDark: boolean;
  } | null>(null);

  useEffect(() => {
    syncDocumentTheme(theme);
  }, [theme]);

  const applyWithWipe = useCallback((nextMode: ThemeMode, origin?: ThemeWipeOrigin) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      setThemeState(nextMode);
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      syncDocumentTheme(nextMode);
      setThemeState(nextMode);
      return;
    }

    const x = origin?.x ?? window.innerWidth * 0.72;
    const y = origin?.y ?? 42;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => ViewTransitionLike;
    };

    if (typeof docWithVT.startViewTransition === 'function') {
      const transition = docWithVT.startViewTransition(() => {
        flushSync(() => {
          syncDocumentTheme(nextMode);
          setThemeState(nextMode);
        });
      });

      void transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 620,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          // Ignore aborted transition if user toggles rapidly
        });
      return;
    }

    // Smooth fallback radial wipe for browsers without View Transitions API
    const wipeKey = Date.now();
    setFallbackWipe({
      key: wipeKey,
      x,
      y,
      size: endRadius * 2,
      toDark: nextMode === 'dark',
    });
    syncDocumentTheme(nextMode);
    setThemeState(nextMode);
    window.setTimeout(() => {
      setFallbackWipe((curr) => (curr?.key === wipeKey ? null : curr));
    }, 660);
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode, origin?: ThemeWipeOrigin) => {
      if (mode === theme) return;
      applyWithWipe(mode, origin);
    },
    [applyWithWipe, theme]
  );

  const toggleTheme = useCallback(
    (origin?: ThemeWipeOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      applyWithWipe(next, origin);
    },
    [applyWithWipe, theme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
      {fallbackWipe && (
        <span
          key={fallbackWipe.key}
          aria-hidden="true"
          className="theme-wipe-fallback-ring"
          style={{
            left: `${fallbackWipe.x}px`,
            top: `${fallbackWipe.y}px`,
            width: `${fallbackWipe.size}px`,
            height: `${fallbackWipe.size}px`,
            background: fallbackWipe.toDark
              ? 'radial-gradient(circle, rgba(7,8,10,0.45) 0%, rgba(200,255,46,0.12) 78%, transparent 100%)'
              : 'radial-gradient(circle, rgba(245,246,249,0.55) 0%, rgba(163,230,53,0.16) 78%, transparent 100%)',
          }}
        />
      )}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
