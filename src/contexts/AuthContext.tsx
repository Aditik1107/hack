import React, { createContext, useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  fetchUserAccountRecord,
  isUserEmailVerified,
  signOutUser,
} from '@/services/authService';
import type { UserAccountRecord, UserRole } from '@/types/auth';

export interface RefreshedAuthSnapshot {
  session: Session | null;
  authUser: User | null;
  userRecord: UserAccountRecord | null;
}

export interface AuthContextValue {
  session: Session | null;
  authUser: User | null;
  userRecord: UserAccountRecord | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  onboardingCompleted: boolean;
  loading: boolean;
  accountError: string | null;
  refreshAccount: () => Promise<RefreshedAuthSnapshot>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userRecord, setUserRecord] = useState<UserAccountRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [accountError, setAccountError] = useState<string | null>(null);

  const loadAccount = useCallback(async (currentUser: User | null): Promise<UserAccountRecord | null> => {
    if (!currentUser) {
      setUserRecord(null);
      setAccountError(null);
      return null;
    }

    let res = await fetchUserAccountRecord(currentUser.id);
    if (!res.ok) {
      // Retry once briefly in case the Postgres signup trigger just finished committing
      await new Promise((resolve) => setTimeout(resolve, 350));
      res = await fetchUserAccountRecord(currentUser.id);
    }

    if (res.ok && res.data) {
      setUserRecord(res.data);
      setAccountError(null);
      return res.data;
    }

    setUserRecord(null);
    setAccountError(res.message);
    return null;
  }, []);

  const refreshAccount = useCallback(async (): Promise<RefreshedAuthSnapshot> => {
    if (!isSupabaseConfigured || !supabase) {
      return { session: null, authUser: null, userRecord: null };
    }
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const activeSession = sessionData.session ?? null;
      setSession(activeSession);

      const { data: userData } = await supabase.auth.getUser();
      const resolvedUser = userData.user ?? activeSession?.user ?? null;
      setAuthUser(resolvedUser);

      if (!resolvedUser) {
        setUserRecord(null);
        setAccountError(null);
        return { session: activeSession, authUser: null, userRecord: null };
      }

      const record = await loadAccount(resolvedUser);
      return { session: activeSession, authUser: resolvedUser, userRecord: record };
    } finally {
      setLoading(false);
    }
  }, [loadAccount]);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const initialize = async () => {
      try {
        const { data } = await client.auth.getSession();
        if (!mounted) return;

        setSession(data.session);
        setAuthUser(data.session?.user ?? null);

        if (data.session?.user) {
          await loadAccount(data.session.user);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void initialize();

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        setUserRecord((prev) => (prev && prev.id === nextSession.user.id ? prev : null));
        setLoading(true);
        void loadAccount(nextSession.user).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setUserRecord(null);
        setAccountError(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadAccount]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setSession(null);
    setAuthUser(null);
    setUserRecord(null);
    setAccountError(null);
  }, []);

  const isAuthenticated = Boolean(session && authUser);
  const emailVerified = isUserEmailVerified(authUser);
  const role: UserRole | null = userRecord?.role ?? null;
  const onboardingCompleted = Boolean(userRecord?.onboarding_completed);

  return (
    <AuthContext.Provider
      value={{
        session,
        authUser,
        userRecord,
        role,
        isAuthenticated,
        isEmailVerified: emailVerified,
        onboardingCompleted,
        loading,
        accountError,
        refreshAccount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
