import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { callBff } from '@/lib/bff';
import { callbackUrl, LOGIN_COOKIE, readPendingLogin, returnTo } from '@/lib/google-login';
import { saveSession } from '@/lib/session';

/** Where Cognito sends the browser after Google, with a login code or an error. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const store = await cookies();
  const login = readPendingLogin(store.get(LOGIN_COOKIE.name)?.value, origin);
  store.delete(LOGIN_COOKIE);

  const code = searchParams.get('code');
  // A different state means that this browser didn't start this login.
  if (!login || !code || searchParams.get('state') !== login.state) {
    return returnTo(request, login?.next ?? '/', 'failed');
  }
  try {
    const { session, expiresAt } = await callBff<{ session: string; expiresAt: string }>(
      'POST',
      '/auth/google/finish',
      { body: { code, verifier: login.verifier, callbackUrl: callbackUrl(request) } },
    );
    await saveSession(session, expiresAt);
    return returnTo(request, login.next, 'done');
  } catch (error) {
    console.error('Could not finish a Google login:', error);
    return returnTo(request, login.next, 'failed');
  }
}
