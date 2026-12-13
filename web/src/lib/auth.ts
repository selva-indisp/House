/**
 * Login rules, plus pretend versions of the login calls.
 *
 * No text is sent and Google is never contacted. Any code works except {@link WRONG_CODE}.
 * Replace the bodies of the async functions with calls to the bff before this goes live.
 */

export type User = { name: string; phone?: string; email?: string };

export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 30;
const WRONG_CODE = '000000';

/**
 * Keeps the 10 digits of an Indian mobile number, however it was typed or pasted.
 *
 * Digits that start with 91 can be a country code still being typed, or a number that really
 * starts with 91. Up to 11 are kept as they are until the 12th settles it.
 */
export function cleanPhone(input: string): string {
  const digits = input.replace(/\D/g, '').replace(/^0+/, '');
  if (/^91[6-9]\d{9}/.test(digits)) return digits.slice(2, 12);
  return digits.startsWith('91') && digits.length === 11 ? digits : digits.slice(0, 10);
}

export const isMobile = (phone: string) => /^[6-9]\d{9}$/.test(phone);

export const formatPhone = (phone: string) => `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Accounts made since the page loaded, so logging in again skips the name step. */
const accounts = new Map<string, User>();

export async function sendCode(_phone: string): Promise<void> {
  await wait(800);
}

/** `user` is null when the code is right but the number has no account yet. */
export async function verifyCode(
  phone: string,
  code: string,
): Promise<{ ok: false } | { ok: true; user: User | null }> {
  await wait(900);
  if (code === WRONG_CODE) return { ok: false };
  return { ok: true, user: accounts.get(phone) ?? null };
}

export async function createAccount(phone: string, name: string): Promise<User> {
  await wait(600);
  const user = { name: name.trim(), phone };
  accounts.set(phone, user);
  return user;
}

export async function logInWithGoogle(): Promise<User> {
  await wait(1100);
  return { name: 'Asha', email: 'asha@example.com' };
}
