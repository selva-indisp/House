import { describe, expect, it } from 'vitest';
import { safeNext, withLogin } from './google-login';

describe('safeNext', () => {
  const next = (value: string | null) => safeNext(value, 'https://shop.test');

  it.each(['/', '/shop', '/shop?tag=gold', '/product/jhumka#care'])('keeps %s', (path) => {
    expect(next(path)).toBe(path);
  });

  it.each([
    null,
    '',
    'shop',
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/x/..//evil.com',
    '/.//evil.com',
    '/\t/evil.com',
    '//',
    'javascript:alert(1)',
    '/auth/callback',
    '/auth/google?next=/shop',
    `/${'a'.repeat(1000)}`,
  ])('replaces %j with the homepage', (path) => {
    expect(next(path)).toBe('/');
  });

  it('forgets the result of an earlier login', () => {
    expect(next('/shop?login=failed&tag=gold')).toBe('/shop?tag=gold');
  });
});

describe('withLogin', () => {
  it.each([
    ['/', '/?login=done'],
    ['/shop?tag=gold', '/shop?tag=gold&login=done'],
    ['/product/jhumka#care', '/product/jhumka?login=done#care'],
  ])('adds the result to %s', (next, expected) => {
    expect(withLogin(next, 'done')).toBe(expected);
  });
});
