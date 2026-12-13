import { Inject, Injectable } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import type { EntryFieldTypes } from 'contentful';
import { CONTENTFUL_CLIENT, type ContentfulClient } from '../contentful/contentful.module.js';
import { readContentful } from '../contentful/read-contentful.js';

type UserSkeleton = {
  contentTypeId: 'user';
  fields: {
    id: EntryFieldTypes.Symbol;
    name: EntryFieldTypes.Symbol;
    email: EntryFieldTypes.Symbol;
    isVerified?: EntryFieldTypes.Boolean;
  };
};

export class User {
  @ApiProperty({ example: '1' })
  id: string;

  @ApiProperty({ example: 'Asha' })
  name: string;

  @ApiProperty({ example: 'asha@example.com' })
  email: string;

  @ApiProperty({ example: true })
  isVerified: boolean;
}

@Injectable()
export class UsersService {
  constructor(@Inject(CONTENTFUL_CLIENT) private readonly contentful: ContentfulClient) {}

  async findAll(): Promise<User[]> {
    const { items } = await readContentful('users', () =>
      this.contentful.getEntries<UserSkeleton>({
        content_type: 'user',
        order: ['fields.name'],
        limit: 100,
      }),
    );
    return items.map(({ fields }) => ({
      id: fields.id,
      name: fields.name,
      email: fields.email,
      isVerified: fields.isVerified ?? false,
    }));
  }
}
