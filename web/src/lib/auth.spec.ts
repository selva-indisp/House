import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanPhone,
  createAccount,
  formatPhone,
  isMobile,
  logInWithGoogle,
  verifyCode,
} from './auth';

describe('cleanPhone', () => {
  it.each([
    ['98765 43210', '9876543210'],
    ['+91 98765 43210', '9876543210'],
    ['0091-98765-43210', '9876543210'],
    ['098765 43210', '9876543210'],
    ['98765abc', '98765'],
    ['', ''],
  ])('turns %j into %j', (input, expected) => {
    expect(cleanPhone(input)).toBe(expected);
  });

  const type = (keys: string) => [...keys].reduce((field, key) => cleanPhone(field + key), '');

  it('drops +91 when it is typed one key at a time', () => {
    expect(type('+919876543210')).toBe('9876543210');
  });

  it('ignores an 11th digit', () => {
    expect(type('98765432101')).toBe('9876543210');
  });

  it('keeps an 11th digit after 91 visible, so it is caught rather than texted', () => {
    expect(isMobile(type('91234567890'))).toBe(false);
    expect(type('912345678901')).toBe('9123456789');
  });
});

describe('isMobile', () => {
  it.each(['9876543210', '6000000000'])('accepts %s', (phone) => {
    expect(isMobile(phone)).toBe(true);
  });

  it.each(['', '987654321', '5876543210', '98765432101'])('rejects %j', (phone) => {
    expect(isMobile(phone)).toBe(false);
  });
});

it('formats a number for reading', () => {
  expect(formatPhone('9876543210')).toBe('+91 98765 43210');
});

describe('pretend login', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle<T>(promise: Promise<T>): Promise<T> {
    await vi.runAllTimersAsync();
    return promise;
  }

  it('rejects 000000', async () => {
    expect(await settle(verifyCode('9876543210', '000000'))).toEqual({ ok: false });
  });

  it('asks for a name the first time and remembers it the next time', async () => {
    expect(await settle(verifyCode('9876543210', '123456'))).toEqual({ ok: true, user: null });
    const user = await settle(createAccount('9876543210', '  Asha  '));
    expect(user).toEqual({ name: 'Asha', phone: '9876543210' });
    expect(await settle(verifyCode('9876543210', '123456'))).toEqual({ ok: true, user });
  });

  it('logs in with Google', async () => {
    expect((await settle(logInWithGoogle())).name).toBeTruthy();
  });
});
