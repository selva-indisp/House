'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { LOGGED_IN_COOKIE, type User } from '@/lib/auth';
import { logOut as endSession } from '@/lib/auth-actions';
import { useStore } from '../store';

type Auth = {
  user: User | null;
  logIn: (user: User) => void;
  logOut: () => Promise<void>;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
};

const AuthContext = createContext<Auth | null>(null);

/** Null when nobody is logged in, or when we can't tell right now. */
async function whoIsLoggedIn(): Promise<User | null> {
  if (!document.cookie.split('; ').includes(`${LOGGED_IN_COOKIE}=1`)) return null;
  try {
    const res = await fetch('/api/me');
    return res.ok ? ((await res.json()) as { user: User | null }).user : null;
  } catch {
    return null;
  }
}

/** How a Google login went, from the address it returned to. Removes it from the address. */
function takeLoginResult(): string | null {
  const url = new URL(window.location.href);
  const result = url.searchParams.get('login');
  if (result === null) return null;
  url.searchParams.delete('login');
  window.history.replaceState(null, '', url);
  return result;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const { toast } = useStore();

  // Pages are the same for everyone, so who is logged in is looked up after they load.
  useEffect(() => {
    let active = true;
    whoIsLoggedIn().then((current) => {
      if (!active) return;
      // Someone who logged in meanwhile is newer than this answer.
      setUser((now) => now ?? current);
      const result = takeLoginResult();
      if (result === 'done' && current) {
        toast(`Welcome, ${current.name}`);
      } else if (result !== null) {
        // Also when the login worked but we can't see who it is, such as when cookies are blocked.
        toast('We couldn’t log you in with Google. Please try again.');
      }
    });
    return () => {
      active = false;
    };
  }, [toast]);

  const logOut = useCallback(async () => {
    await endSession();
    setUser(null);
  }, []);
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
