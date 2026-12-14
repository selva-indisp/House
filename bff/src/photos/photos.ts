import { Inject, Injectable, Logger } from '@nestjs/common';
import { traceCall } from '../logging/trace.js';

export type BlobPage = {
  blobs: { pathname: string; url: string; uploadedAt: Date }[];
  cursor?: string;
  hasMore: boolean;
};
export type ListBlobs = (options: { cursor?: string }) => Promise<BlobPage>;
export type PhotoCache = {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options?: { ttl?: number; tags?: string[] }): Promise<void>;
};

/** Null when the Blob store isn't set up. */
export const LIST_BLOBS = Symbol('LIST_BLOBS');
export const PHOTO_CACHE = Symbol('PHOTO_CACHE');

/** Clear this tag after uploading, to show the new photos before the hour is up. */
const CACHE_TAG = 'house-jewel-photos';
// Every listing counts towards Vercel's monthly limit, and Blob stops working above it.
const ONE_HOUR = 60 * 60;

/** <category slug>/<jewel slug>/<number>.png */
const PHOTO_PATH = /^([^/]+\/[^/]+)\/([1-9]\d*)\.png$/;

/** Jewel photos in Vercel Blob. Uploading them: docs/jewel-photos.md in the repo root. */
@Injectable()
export class Photos {
  private readonly logger = new Logger(Photos.name);

  constructor(
    @Inject(LIST_BLOBS) private readonly list: ListBlobs | null,
    @Inject(PHOTO_CACHE) private readonly cache: PhotoCache,
  ) {}

  /** Photo addresses in display order, by "<category slug>/<jewel slug>". Empty on failure. */
  async urls(): Promise<Map<string, string[]>> {
    const list = this.list;
    if (!list) return new Map();

    const saved = await this.cache.get(CACHE_TAG).catch((error) => this.cacheFailed(error));
    if (saved) return new Map(saved as [string, string[]][]);

    try {
      const blobs = await traceCall('Vercel Blob list', () => listAll(list), {
        describe: ({ length }) => ({ items: length }),
      });
      const urls = byJewel(blobs);
      await this.cache
        .set(CACHE_TAG, [...urls], { ttl: ONE_HOUR, tags: [CACHE_TAG] })
        .catch((error) => this.cacheFailed(error));
      return urls;
    } catch (error) {
      this.logger.error(`Could not list photos in Vercel Blob: ${error}`);
      return new Map();
    }
  }

  private cacheFailed(error: unknown): void {
    this.logger.warn(`The photo cache failed: ${error}`);
  }
}

async function listAll(list: ListBlobs): Promise<BlobPage['blobs']> {
  const blobs: BlobPage['blobs'] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

function byJewel(blobs: BlobPage['blobs']): Map<string, string[]> {
  const photos = blobs
    .flatMap(({ pathname, url, uploadedAt }) => {
      const [, folder, number] = PHOTO_PATH.exec(pathname) ?? [];
      // A replaced photo keeps its address, so the upload time stops browsers showing the old one.
      return folder
        ? [{ folder, number: Number(number), url: `${url}?v=${new Date(uploadedAt).getTime()}` }]
        : [];
    })
    .sort((a, b) => a.number - b.number);

  const urls = new Map<string, string[]>();
  for (const { folder, url } of photos) urls.set(folder, [...(urls.get(folder) ?? []), url]);
  return urls;
}
