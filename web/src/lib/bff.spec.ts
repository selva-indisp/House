import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readBff } from './bff';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('BFF_URL', 'https://bff.test/');
  vi.stubEnv('BFF_API_KEY', 'test-key');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('readBff', () => {
  it('sends the key as x-api-key and returns the response', async () => {
    fetchMock.mockResolvedValue(Response.json([{ slug: 'a' }]));
    expect(await readBff('/jewels')).toEqual([{ slug: 'a' }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://bff.test/jewels');
    expect(new Headers(init?.headers).get('x-api-key')).toBe('test-key');
  });

  it('fails with the status when the bff refuses, without revealing the key', async () => {
    fetchMock.mockResolvedValue(new Response('no', { status: 401 }));
    const error = await readBff('/jewels').catch((e: Error) => e);
    expect(String(error)).toContain('/jewels returned 401');
    expect(String(error)).not.toContain('test-key');
  });

  it.each(['BFF_URL', 'BFF_API_KEY'])('names %s when it is missing', async (name) => {
    vi.stubEnv(name, '');
    await expect(readBff('/jewels')).rejects.toThrow(name);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
