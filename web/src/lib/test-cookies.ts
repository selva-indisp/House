import { vi } from 'vitest';

/** Stands in for the cookies of one request, and records what a response would set. */
export const jar = {
  now: new Map<string, string>(),
  options: new Map<string, Record<string, unknown>>(),
  deleted: [] as unknown[],
  reset(cookies: Record<string, string> = {}) {
    jar.now = new Map(Object.entries(cookies));
    jar.options = new Map();
    jar.deleted = [];
  },
};

export const nextHeaders = {
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = jar.now.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string, options: Record<string, unknown>) => {
      jar.now.set(name, value);
      jar.options.set(name, options);
    },
    delete: (cookie: string | { name: string; path?: string }) => {
      jar.now.delete(typeof cookie === 'string' ? cookie : cookie.name);
      jar.deleted.push(cookie);
    },
  })),
};
