import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { callBff } from '@/lib/bff';
import {
  callbackUrl,
  LOGIN_COOKIE,
  type PendingLogin,
  returnTo,
  safeNext,
} from '@/lib/google-login';

/** Where the Google button goes. Sends the browser to Google, through AWS Cognito. */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get('next'), request.nextUrl.origin);
  try {
    const { url, state, verifier } = await callBff<{
      url: string;
      state: string;
      verifier: string;
    }>('POST', '/auth/google/start', { body: { callbackUrl: callbackUrl(request) } });
    const login: PendingLogin = { state, verifier, next };
    (await cookies()).set(LOGIN_COOKIE.name, JSON.stringify(login), {
      path: LOGIN_COOKIE.path,
      maxAge: 10 * 60,
      httpOnly: true,
      // Not strict: the browser must send it when it comes back from Cognito.
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    return NextResponse.redirect(url, 302);
  } catch (error) {
    console.error('Could not start a Google login:', error);
    return returnTo(request, next, 'failed');
  }
}
