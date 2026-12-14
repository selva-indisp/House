import { BffError, callBff } from '@/lib/bff';
import { type Customer, clearSession, readSession, toUser } from '@/lib/session';

/** Who is logged in. Separate from the pages, so they stay static and shared by everyone. */
export async function GET() {
  const headers = { 'cache-control': 'private, no-store' };
  const session = await readSession();
  if (!session) {
    await clearSession();
    return Response.json({ user: null }, { headers });
  }
  try {
    const user = toUser(await callBff<Customer>('GET', '/auth/me', { session }));
    return Response.json({ user }, { headers });
  } catch (error) {
    if (error instanceof BffError && error.code === 'session_expired') {
      await clearSession();
      return Response.json({ user: null }, { headers });
    }
    // Keep the cookies: a short outage must not log everyone out.
    console.error('Could not check who is logged in:', error);
    return Response.json({ error: 'unavailable' }, { status: 502, headers });
  }
}
