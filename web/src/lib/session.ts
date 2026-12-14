import 'server-only';
import { cookies } from 'next/headers';
import { LOGGED_IN_COOKIE, type User } from './auth';

const SESSION_COOKIE = 'hoab_session';

/** What the bff sends for a customer. */
export type Customer = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
};

export const toUser = ({ name, email, phone }: Customer): User => ({
  name: name ?? email ?? 'Your account',
  email: email ?? undefined,
  phone: phone?.replace(/^\+91/, ''),
});

export async function readSession(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function saveSession(session: string, expiresAt: string): Promise<void> {
  const options = {
    expires: new Date(expiresAt),
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  } as const;
  const store = await cookies();
  store.set(SESSION_COOKIE, session, { ...options, httpOnly: true });
  store.set(LOGGED_IN_COOKIE, '1', options);
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(LOGGED_IN_COOKIE);
}
