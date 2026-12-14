import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { logOut } from './auth-actions';
import { callBff } from './bff';
import { jar } from './test-cookies';

vi.mock('next/headers', async () => (await import('./test-cookies')).nextHeaders);
vi.mock('./bff', async (original) => ({ ...(await original()), callBff: vi.fn() }));

beforeEach(() => {
  jar.reset({ hoab_session: 'refresh-1', hoab_in: '1' });
  vi.mocked(callBff).mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('clears the cookies and cancels the session', async () => {
  await logOut();
  expect(jar.now.size).toBe(0);
  expect(callBff).toHaveBeenCalledWith('POST', '/auth/logout', { session: 'refresh-1' });
});

it('logs out this browser even when the session cannot be cancelled', async () => {
  vi.mocked(callBff).mockRejectedValue(new Error('down'));
  await logOut();
  expect(jar.now.size).toBe(0);
});

it('does not call the bff without a session', async () => {
  jar.reset({});
  await logOut();
  expect(callBff).not.toHaveBeenCalled();
});
