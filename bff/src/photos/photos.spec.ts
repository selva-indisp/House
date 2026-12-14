import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BlobPage, Photos } from './photos.js';

const HOST = 'https://store.public.blob.vercel-storage.com';
const file = (pathname: string, uploadedAt = 1) => ({
  pathname,
  url: `${HOST}/${pathname}`,
  uploadedAt: new Date(uploadedAt),
});
const page = (...pathnames: string[]): BlobPage => ({
  blobs: pathnames.map((p) => file(p)),
  hasMore: false,
});

describe('Photos', () => {
  const list = vi.fn<(options: { cursor?: string }) => Promise<BlobPage>>();
  let saved: Map<string, unknown>;
  let cache: {
    get: (key: string) => Promise<unknown>;
    set: (key: string, value: unknown) => Promise<void>;
  };
  let photos: Photos;

  beforeEach(() => {
    saved = new Map();
    cache = {
      get: async (key) => saved.get(key) ?? null,
      set: async (key, value) => void saved.set(key, value),
    };
    list.mockReset();
    photos = new Photos(list, cache);
  });

  afterEach(() => vi.restoreAllMocks());

  const numbers = async (category = 'rings', slug = 'solitaire') =>
    ((await photos.urls()).get(`${category}/${slug}`) ?? []).map((url) =>
      new URL(url).pathname.split('/').pop(),
    );

  it('orders photos by their number, not as text', async () => {
    list.mockResolvedValue(
      page('rings/solitaire/10.png', 'rings/solitaire/1.png', 'rings/solitaire/2.png'),
    );
    expect(await numbers()).toEqual(['1.png', '2.png', '10.png']);
  });

  it('keeps each jewel to its own folder', async () => {
    list.mockResolvedValue(page('rings/solitaire/1.png', 'rings/solitaire-2/2.png'));
    expect(await numbers()).toEqual(['1.png']);
    expect(await numbers('necklaces')).toEqual([]);
  });

  it('ignores files that break the naming rule', async () => {
    list.mockResolvedValue(
      page(
        'rings/solitaire/',
        'rings/solitaire/front.png',
        'rings/solitaire/1.jpg',
        'rings/solitaire/01.png',
        'rings/solitaire/old/1.png',
        'rings/1.png',
        'rings/solitaire/3.png',
      ),
    );
    expect(await numbers()).toEqual(['3.png']);
  });

  it('changes the address when a photo is replaced', async () => {
    list.mockResolvedValue({ blobs: [file('rings/solitaire/1.png', 1234)], hasMore: false });
    expect((await photos.urls()).get('rings/solitaire')).toEqual([
      `${HOST}/rings/solitaire/1.png?v=1234`,
    ]);
  });

  it('reads every page', async () => {
    list.mockImplementation(async ({ cursor }) =>
      cursor === 'next'
        ? page('rings/solitaire/2.png')
        : { ...page('rings/solitaire/1.png'), hasMore: true, cursor: 'next' },
    );
    expect(await numbers()).toEqual(['1.png', '2.png']);
  });

  it('lists the store once, then uses the saved answer', async () => {
    list.mockResolvedValue(page('rings/solitaire/1.png'));
    await photos.urls();
    expect(await numbers()).toEqual(['1.png']);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('remembers an empty store too', async () => {
    list.mockResolvedValue(page());
    await photos.urls();
    await photos.urls();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('has no photos when the store cannot be read, and tries again next time', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    list.mockRejectedValueOnce(new Error('down')).mockResolvedValue(page('rings/solitaire/1.png'));
    expect(await numbers()).toEqual([]);
    expect(error).toHaveBeenCalledOnce();
    expect(await numbers()).toEqual(['1.png']);
  });

  it('still reads the store when the cache fails', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    cache.get = async () => Promise.reject(new Error('cache down'));
    cache.set = async () => Promise.reject(new Error('cache down'));
    list.mockResolvedValue(page('rings/solitaire/1.png'));
    expect(await numbers()).toEqual(['1.png']);
  });

  it('has no photos when the store is not set up', async () => {
    expect(await new Photos(null, cache).urls()).toEqual(new Map());
  });
});
