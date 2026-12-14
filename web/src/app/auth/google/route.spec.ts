import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BffError, callBff } from '@/lib/bff';
import { jar } from '@/lib/test-cookies';
import { GET } from './route';

vi.mock('next/headers', async () => (await import('@/lib/test-cookies')).nextHeaders);
vi.mock('@/lib/bff', async (original) => ({ ...(await original()), callBff: vi.fn() }));

beforeEach(() => {
  jar.reset();
  vi.mocked(callBff).mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const open = (query: string) => GET(new NextRequest(`https://shop.test/auth/google${query}`));

it('sends the browser to Google and remembers the login', async () => {
  vi.mocked(callBff).mockResolvedValue({
    url: 'https://login.test/x',
    state: 's-1',
    verifier: 'v-1',
  });
  const res = await open('?next=%2Fshop%3Ftag%3Dgold');
  expect(res.status).toBe(302);
  expect(res.headers.get('location')).toBe('https://login.test/x');
  expect(callBff).toHaveBeenCalledWith('POST', '/auth/google/start', {
    body: { callbackUrl: 'https://shop.test/auth/callback' },
  });
  expect(JSON.parse(jar.now.get('hoab_login') ?? '')).toEqual({
    state: 's-1',
    verifier: 'v-1',
    next: '/shop?tag=gold',
  });
  expect(jar.options.get('hoab_login')).toMatchObject({
    httpOnly: true,
    sameSite: 'lax',
    path: '/auth',
    maxAge: 600,
  });
});

it('returns to the page when login is unavailable', async () => {
  vi.mocked(callBff).mockRejectedValue(new BffError('/x', 503, 'login_unavailable'));
  const res = await open('?next=/shop');
  expect(res.headers.get('location')).toBe('https://shop.test/shop?login=failed');
  expect(jar.now.size).toBe(0);
});
