import 'server-only';

/** Reads from the bff. The key stays on the server: browsers never call the bff themselves. */
export async function readBff<T>(path: string): Promise<T> {
  const url = `${env('BFF_URL').replace(/\/$/, '')}${path}`;
  const res = await fetch(url, {
    headers: { 'x-api-key': env('BFF_API_KEY') },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`The bff request ${path} returned ${res.status}`);
  return res.json();
}

function env(name: 'BFF_URL' | 'BFF_API_KEY'): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See web/.env.example.`);
  return value;
}
