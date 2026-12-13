'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { User } from '@/lib/auth';

type Auth = {
  user: User | null;
  logIn: (user: User) => void;
  logOut: () => void;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
};

const AuthContext = createContext<Auth | null>(null);

/** The logged-in user is kept in memory only, so a refresh logs them out. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const logOut = useCallback(() => setUser(null), []);
  const openLogin = useCallback(() => setLoginOpen(true), []);
  const closeLogin = useCallback(() => setLoginOpen(false), []);

  const value = useMemo<Auth>(
    () => ({ user, logIn: setUser, logOut, loginOpen, openLogin, closeLogin }),
    [user, logOut, loginOpen, openLogin, closeLogin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
