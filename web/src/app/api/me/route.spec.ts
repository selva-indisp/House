import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BffError, callBff } from '@/lib/bff';
import { jar } from '@/lib/test-cookies';
import { GET } from './route';

vi.mock('next/headers', async () => (await import('@/lib/test-cookies')).nextHeaders);
vi.mock('@/lib/bff', async (original) => ({ ...(await original()), callBff: vi.fn() }));

const COOKIES = { hoab_session: 'refresh-1', hoab_in: '1' };
const CUSTOMER = { id: 'customer-1', name: 'Asha', email: 'asha@example.com', phone: null };

beforeEach(() => {
  jar.reset(COOKIES);
  vi.mocked(callBff).mockReset().mockResolvedValue(CUSTOMER);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const me = async () => {
  const res = await GET();
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  return { status: res.status, body: await res.json() };
};

it('returns who is logged in, without the customer ID', async () => {
  expect(await me()).toEqual({
    status: 200,
    body: { user: { name: 'Asha', email: 'asha@example.com' } },
  });
  expect(callBff).toHaveBeenCalledWith('GET', '/auth/me', { session: 'refresh-1' });
});

it('uses the email for a customer without a name', async () => {
  vi.mocked(callBff).mockResolvedValue({ ...CUSTOMER, name: null });
  expect((await me()).body.user.name).toBe('asha@example.com');
});

it('answers nobody without a session, and clears a left-over flag', async () => {
  jar.reset({ hoab_in: '1' });
  expect(await me()).toEqual({ status: 200, body: { user: null } });
  expect(callBff).not.toHaveBeenCalled();
  expect(jar.now.size).toBe(0);
});

it('logs out when the session has expired', async () => {
  vi.mocked(callBff).mockRejectedValue(new BffError('/auth/me', 401, 'session_expired'));
  expect(await me()).toEqual({ status: 200, body: { user: null } });
  expect(jar.now.size).toBe(0);
});

it.each([
  ['Cognito is down', new BffError('/auth/me', 502, 'login_failed')],
  ['our bff key is wrong', new BffError('/auth/me', 401)],
  ['the bff does not answer', new TypeError('fetch failed')],
])('keeps the customer logged in when %s', async (_, error) => {
  vi.mocked(callBff).mockRejectedValue(error);
  expect((await me()).status).toBe(502);
  expect(Object.fromEntries(jar.now)).toEqual(COOKIES);
});
