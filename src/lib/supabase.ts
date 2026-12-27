import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { createLocalDbClient } from '@/lib/localDbClient';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  '';

const hasRealUrl = /^https?:\/\/.+/i.test(supabaseUrl) && !supabaseUrl.includes('YOUR_PROJECT_URL');
const hasRealKey =
  Boolean(supabasePublishableKey) && !supabasePublishableKey.includes('YOUR_PUBLISHABLE_KEY');

const REMEMBER_ME_KEY = 'meritiq-remember-me';

export function getRememberMePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setRememberMePreference(remember: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBER_ME_KEY, remember ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Routes Supabase auth session tokens to localStorage (Remember Me enabled)
 * or sessionStorage (Remember Me disabled, cleared when browser closes).
 */
const adaptiveAuthStorage: SupportedStorage = {
  getItem: (key: string) => {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    if (typeof window === 'undefined') return;
    try {
      if (getRememberMePreference()) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  },
  removeItem: (key: string) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  },
};

const isLocalDevHost =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));

/**
 * True when real cloud Supabase credentials are configured in .env.local.
 */
export const isCloudSupabaseConfigured = hasRealUrl && hasRealKey;

/**
 * True when using the built-in local SQLite database server (`npm run db-server`).
 */
export const isUsingLocalDatabase = !isCloudSupabaseConfigured && isLocalDevHost;

/**
 * True when either cloud Supabase or the local SQLite database is active.
 */
export const isSupabaseConfigured = isCloudSupabaseConfigured || isUsingLocalDatabase;

export const supabase: SupabaseClient | null = isCloudSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storage: adaptiveAuthStorage,
      },
    })
  : isUsingLocalDatabase
    ? createLocalDbClient(adaptiveAuthStorage)
    : null;
