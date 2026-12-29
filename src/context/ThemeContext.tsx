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

  const [inkTrail, setInkTrail] = useState<{
    key: number;
    x: number;
    y: number;
    size: number;
    toDark: boolean;
  } | null>(null);

  useEffect(() => {
    syncDocumentTheme(theme);
  }, [theme]);

  const applyWithInkWipe = useCallback((nextMode: ThemeMode, origin?: ThemeWipeOrigin) => {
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
    const y = origin?.y ?? 44;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    // Multiply by 3.4 so even the innermost concave lobe of the organic ink blot clears every corner
    const inkSize = Math.ceil(endRadius * 3.4);
    const inkHalf = Math.ceil(inkSize / 2);

    const root = document.documentElement;
    root.style.setProperty('--ink-x', `${Math.round(x)}px`);
    root.style.setProperty('--ink-y', `${Math.round(y)}px`);
    root.style.setProperty('--ink-size', `${inkSize}px`);
    root.style.setProperty('--ink-half', `${inkHalf}px`);

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => ViewTransitionLike;
    };

    if (typeof docWithVT.startViewTransition === 'function') {
      root.classList.add('theme-ink-wiping');
      const transition = docWithVT.startViewTransition(() => {
        flushSync(() => {
          syncDocumentTheme(nextMode);
          setThemeState(nextMode);
        });
      });

      void transition.finished
        .catch(() => {
          // Ignore aborted transition if toggled rapidly
        })
        .finally(() => {
          root.classList.remove('theme-ink-wiping');
        });
      return;
    }

    // Organic SVG ink-bleed fallback for browsers without View Transitions API
    const wipeKey = Date.now();
    setInkTrail({
      key: wipeKey,
      x,
      y,
      size: inkSize,
      toDark: nextMode === 'dark',
    });
    syncDocumentTheme(nextMode);
    setThemeState(nextMode);
    window.setTimeout(() => {
      setInkTrail((curr) => (curr?.key === wipeKey ? null : curr));
    }, 1400);
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode, origin?: ThemeWipeOrigin) => {
      if (mode === theme) return;
      applyWithInkWipe(mode, origin);
    },
    [applyWithInkWipe, theme]
  );

  const toggleTheme = useCallback(
    (origin?: ThemeWipeOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      applyWithInkWipe(next, origin);
    },
    [applyWithInkWipe, theme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
      {inkTrail && (
        <svg
          key={inkTrail.key}
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="theme-ink-bleed-overlay"
          style={{
            left: `${inkTrail.x}px`,
            top: `${inkTrail.y}px`,
            width: `${inkTrail.size}px`,
            height: `${inkTrail.size}px`,
          }}
        >
          <path
            d="M100 18 C116 14 128 28 143 27 C159 26 164 44 174 56 C185 69 175 84 182 100 C188 115 174 129 172 144 C170 160 153 163 141 173 C128 184 114 174 100 181 C85 188 71 174 56 172 C41 170 37 153 27 141 C16 128 26 114 19 100 C12 85 26 71 28 56 C30 41 47 37 59 27 C72 16 86 23 100 18 Z"
            fill={inkTrail.toDark ? 'rgba(7,8,10,0.42)' : 'rgba(245,246,249,0.52)'}
          />
        </svg>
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
