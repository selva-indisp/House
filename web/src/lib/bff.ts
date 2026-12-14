import 'server-only';

export class BffError extends Error {
  constructor(
    path: string,
    readonly status: number,
    /** Why, for errors the bff gives a code, such as `session_expired`. */
    readonly code?: string,
  ) {
    super(`The bff request ${path} returned ${status}`);
  }
}

type CallOptions = {
  body?: unknown;
  /** The logged-in customer's session. */
  session?: string;
};

/** Calls the bff. The key stays on the server: browsers never call the bff themselves. */
export async function callBff<T>(
  method: 'GET' | 'POST',
  path: string,
  { body, session }: CallOptions = {},
): Promise<T> {
  const url = `${env('BFF_URL').replace(/\/$/, '')}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      'x-api-key': env('BFF_API_KEY'),
      ...(body !== undefined && { 'content-type': 'application/json' }),
      ...(session && { authorization: `Bearer ${session}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 204) return undefined as T;
  if (res.ok) return res.json();
  const error = (await res.json().catch(() => null)) as { code?: string } | null;
  throw new BffError(path, res.status, error?.code);
}

export const readBff = <T>(path: string): Promise<T> => callBff<T>('GET', path);

function env(name: 'BFF_URL' | 'BFF_API_KEY'): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See web/.env.example.`);
  return value;
}
