import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { list } from '@vercel/blob';
import { getCache } from '@vercel/functions';
import { LIST_BLOBS, type ListBlobs, PHOTO_CACHE, Photos } from './photos.js';

@Module({
  providers: [
    Photos,
    {
      provide: LIST_BLOBS,
      inject: [ConfigService],
      // The SDK finds its own key: a short-lived one on Vercel, BLOB_READ_WRITE_TOKEN elsewhere.
      useFactory: (config: ConfigService): ListBlobs | null =>
        config.get('BLOB_STORE_ID') || config.get('BLOB_READ_WRITE_TOKEN')
          ? ({ cursor }) => list({ cursor, abortSignal: AbortSignal.timeout(10_000) })
          : null,
    },
    // Shared by all running copies of the bff on Vercel, and kept in memory elsewhere.
    { provide: PHOTO_CACHE, useFactory: () => getCache() },
  ],
  exports: [Photos],
})
export class PhotosModule {}
