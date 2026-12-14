'use server';

import { callBff } from './bff';
import { clearSession, readSession } from './session';

/** Logs this browser out at once, and cancels the session so that a copy of it is useless too. */
export async function logOut(): Promise<void> {
  const session = await readSession();
  await clearSession();
  if (!session) return;
  try {
    await callBff<void>('POST', '/auth/logout', { session });
  } catch (error) {
    console.error('Could not cancel the session:', error);
  }
}
