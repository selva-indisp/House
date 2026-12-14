import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BffError, callBff } from '@/lib/bff';
import { jar } from '@/lib/test-cookies';
import { GET } from './route';

vi.mock('next/headers', async () => (await import('@/lib/test-cookies')).nextHeaders);
vi.mock('@/lib/bff', async (original) => ({ ...(await original()), callBff: vi.fn() }));

const LOGIN = JSON.stringify({ state: 's-1', verifier: 'v-1', next: '/shop?tag=gold' });
const EXPIRES = '2026-12-29T10:00:00.000Z';

beforeEach(() => {
  jar.reset({ hoab_login: LOGIN });
  vi.mocked(callBff).mockReset().mockResolvedValue({ session: 'refresh-1', expiresAt: EXPIRES });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const open = async (query: string) => {
  const res = await GET(new NextRequest(`https://shop.test/auth/callback${query}`));
  expect(res.status).toBe(302);
  return res.headers.get('location');
};

it('logs in and returns to the page the customer left', async () => {
  expect(await open('?code=c-1&state=s-1')).toBe('https://shop.test/shop?tag=gold&login=done');
  expect(callBff).toHaveBeenCalledWith('POST', '/auth/google/finish', {
    body: { code: 'c-1', verifier: 'v-1', callbackUrl: 'https://shop.test/auth/callback' },
  });
  expect(Object.fromEntries(jar.now)).toEqual({ hoab_session: 'refresh-1', hoab_in: '1' });
  const shared = { expires: new Date(EXPIRES), path: '/', sameSite: 'lax' };
  expect(jar.options.get('hoab_session')).toMatchObject({ ...shared, httpOnly: true });
  expect(jar.options.get('hoab_in')).toMatchObject(shared);
  expect(jar.options.get('hoab_in')?.httpOnly).toBeFalsy();
  expect(jar.deleted).toContainEqual({ name: 'hoab_login', path: '/auth' });
});

describe('does not log in', () => {
  const loggedOut = () => {
    expect(jar.now.has('hoab_session')).toBe(false);
    expect(jar.now.has('hoab_in')).toBe(false);
    expect(jar.now.has('hoab_login')).toBe(false);
  };

  it.each([
    ['a wrong state', '?code=c-1&state=other'],
    ['no state', '?code=c-1'],
    ['no code', '?state=s-1'],
    ['a customer who cancelled', '?error=access_denied&state=s-1'],
  ])('with %s', async (_, query) => {
    expect(await open(query)).toBe('https://shop.test/shop?tag=gold&login=failed');
    expect(callBff).not.toHaveBeenCalled();
    loggedOut();
  });

  it.each([
    undefined,
    'not json',
    'null',
    '{}',
    '{"state":"","verifier":"v","next":"/shop"}',
  ])('when the remembered login is %j', async (cookie) => {
    jar.reset(cookie === undefined ? {} : { hoab_login: cookie });
    expect(await open('?code=c-1&state=')).toBe('https://shop.test/?login=failed');
    expect(callBff).not.toHaveBeenCalled();
    loggedOut();
  });

  it('when the bff refuses the code', async () => {
    vi.mocked(callBff).mockRejectedValue(new BffError('/x', 400, 'code_expired'));
    expect(await open('?code=c-1&state=s-1')).toBe('https://shop.test/shop?tag=gold&login=failed');
    loggedOut();
  });

  it('twice with the same address', async () => {
    await open('?code=c-1&state=s-1');
    expect(await open('?code=c-1&state=s-1')).toBe('https://shop.test/?login=failed');
    expect(callBff).toHaveBeenCalledOnce();
  });
});

it('never leaves our site, even with a changed cookie', async () => {
  jar.reset({
    hoab_login: JSON.stringify({ state: 's-1', verifier: 'v-1', next: '//evil.com' }),
  });
  expect(await open('?code=c-1&state=s-1')).toBe('https://shop.test/?login=done');
});
