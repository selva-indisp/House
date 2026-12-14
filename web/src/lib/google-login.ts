import { type NextRequest, NextResponse } from 'next/server';

/** Remembers a login while the customer is at Google. Sent only to the addresses under /auth. */
export const LOGIN_COOKIE = { name: 'hoab_login', path: '/auth' };

export type PendingLogin = { state: string; verifier: string; next: string };

const MAX_NEXT = 1000;

/** The page to return to. Anything that isn't a page of ours becomes the homepage. */
export function safeNext(next: string | null, origin: string): string {
  if (!next?.startsWith('/') || next.length > MAX_NEXT || !URL.canParse(next, origin)) return '/';
  const url = new URL(next, origin);
  // Browsers read a path that starts with // as another site.
  const ours = url.origin === origin && !url.pathname.startsWith('//');
  if (!ours || url.pathname.startsWith('/auth/')) return '/';
  if (url.searchParams.has('login')) url.searchParams.delete('login');
  return url.pathname + url.search + url.hash;
}

/** Tells the page how the login went. AuthProvider shows a message and removes it again. */
export function withLogin(next: string, result: 'done' | 'failed'): string {
  const url = new URL(next, 'http://ours');
  url.searchParams.set('login', result);
  return url.pathname + url.search + url.hash;
}

export const callbackUrl = (request: NextRequest) => `${request.nextUrl.origin}/auth/callback`;

export function returnTo(request: NextRequest, next: string, result: 'done' | 'failed') {
  return NextResponse.redirect(new URL(withLogin(next, result), request.nextUrl.origin), 302);
}

/** Reads the cookie back. It was in the browser, so anything could be in it. */
export function readPendingLogin(value: string | undefined, origin: string): PendingLogin | null {
  try {
    const { state, verifier, next } = JSON.parse(value ?? '');
    if (typeof state !== 'string' || typeof verifier !== 'string' || !state || !verifier) {
      return null;
    }
    return { state, verifier, next: safeNext(typeof next === 'string' ? next : null, origin) };
  } catch {
    return null;
  }
}
