import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type ContentfulClientApi, createClient } from 'contentful';

export const CONTENTFUL_CLIENT = Symbol('CONTENTFUL_CLIENT');
export type ContentfulClient = ContentfulClientApi<undefined>;

/** The one place the bff connects to Contentful. Import it wherever content is read. */
@Module({
  providers: [
    {
      provide: CONTENTFUL_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ContentfulClient =>
        createClient({
          space: config.getOrThrow<string>('CONTENTFUL_SPACE_ID'),
          environment: config.getOrThrow<string>('CONTENTFUL_ENVIRONMENT'),
          accessToken: config.getOrThrow<string>('CONTENTFUL_DELIVERY_TOKEN'),
          timeout: 10_000,
        }),
    },
  ],
  exports: [CONTENTFUL_CLIENT],
})
export class ContentfulModule {}
