import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Asset, Entry } from 'contentful';
import { CONTENTFUL_CLIENT, type ContentfulClient } from '../contentful/contentful.module.js';
import { readContentful } from '../contentful/read-contentful.js';
import {
  type FilterOptions,
  type Jewel,
  type JewelCategorySkeleton,
  type JewelQuery,
  type JewelSkeleton,
  type Photo,
  TAG_TYPES,
  TAGS,
  type Tag,
  type TagGroup,
  type TagSkeleton,
  type TagType,
} from './jewel.types.js';

// Links to unpublished entries and photos come back as undefined instead of as broken links.
type Resolved = 'WITHOUT_UNRESOLVABLE_LINKS';
type TagEntry = Entry<TagSkeleton, Resolved>;

@Injectable()
export class JewelsService {
  constructor(@Inject(CONTENTFUL_CLIENT) private readonly contentful: ContentfulClient) {}

  async findAll(query: JewelQuery = {}): Promise<Jewel[]> {
    // 1000 is the most Contentful returns at once. A larger catalogue would need paging here.
    const { items } = await readContentful('jewels', () =>
      this.contentful.withoutUnresolvableLinks.getEntries<JewelSkeleton>({
        content_type: 'jewel',
        order: ['-sys.createdAt'],
        include: 1,
        limit: 1000,
      }),
    );
    return items.map(toJewel).filter(matches(query));
  }

  async findOne(slug: string): Promise<Jewel> {
    const jewel = (await this.findAll()).find((j) => j.slug === slug);
    if (!jewel) throw new NotFoundException('Jewel not found');
    return jewel;
  }

  async filters(): Promise<FilterOptions> {
    return readContentful('jewel filters', async () => {
      const tags = await Promise.all([
        this.categories().then((items) => ({ label: 'Category', tag: 'category' as const, items })),
        ...TAG_TYPES.map(async (tag) => toGroup(tag, await this.tags(tag))),
      ]);
      return { tags: tags.filter(hasItems) };
    });
  }

  private async categories(): Promise<Tag[]> {
    const { items } = await this.contentful.getEntries<JewelCategorySkeleton>({
      content_type: 'jewelCategory',
      limit: 1000,
    });
    const order = (n?: number) => n ?? Number.MAX_SAFE_INTEGER;
    return items
      .map(({ fields }) => fields)
      .sort((a, b) => order(a.displayOrder) - order(b.displayOrder) || a.name.localeCompare(b.name))
      .map(({ name, slug }) => ({ label: name, slug }));
  }

  private async tags(type: TagType): Promise<Tag[]> {
    const { items } = await this.contentful.getEntries<TagSkeleton>({
      content_type: type,
      limit: 1000,
    });
    return items
      .map(({ fields }) => ({ label: fields.label, slug: fields.slug }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
}

function toJewel({ sys, fields }: Entry<JewelSkeleton, Resolved>): Jewel {
  const offerPercent = fields.offerPercent ?? null;
  return {
    id: sys.id,
    slug: fields.slug || sys.id,
    name: fields.name,
    category: fields.category
      ? { name: fields.category.fields.name, slug: fields.category.fields.slug }
      : null,
    price: fields.price,
    offerPercent,
    sellingPrice: Math.round((fields.price * (100 - (offerPercent ?? 0))) / 100),
    quantity: fields.quantity,
    badge: fields.badge ?? null,
    colour: fields.colour,
    sizes: fields.sizes ?? [],
    photos: toPhotos(fields.photos, fields.name),
    tags: TAG_TYPES.map((tag) => toGroup(tag, toTags(fields[TAGS[tag].field]))).filter(hasItems),
    shortLine: fields.shortLine,
    description: fields.description,
    details: fields.details,
  };
}

const toGroup = (tag: TagType, items: Tag[]): TagGroup => ({ label: TAGS[tag].label, tag, items });

const hasItems = ({ items }: TagGroup) => items.length > 0;

function toTags(entries: (TagEntry | undefined)[] = []): Tag[] {
  return entries.flatMap((e) => (e ? [{ label: e.fields.label, slug: e.fields.slug }] : []));
}

function toPhotos(assets: (Asset<Resolved> | undefined)[] = [], jewelName: string): Photo[] {
  return assets.flatMap((asset) => {
    const file = asset?.fields.file;
    if (!file) return [];
    return [
      {
        // Contentful leaves out the protocol: //images.ctfassets.net/...
        url: `https:${file.url}`,
        // The title defaults to the file name, so only a written description is used.
        alt: asset.fields.description || jewelName,
        width: file.details?.image?.width ?? null,
        height: file.details?.image?.height ?? null,
      },
    ];
  });
}

/** Any chosen value within a type is enough, but every type used must match. */
function matches(query: JewelQuery): (jewel: Jewel) => boolean {
  const category = toSlugs(query.category);
  const tags = TAG_TYPES.map((tag) => ({ tag, slugs: toSlugs(query[tag]) })).filter(
    ({ slugs }) => slugs.length > 0,
  );
  return (jewel) =>
    (category.length === 0 || category.includes(jewel.category?.slug ?? '')) &&
    tags.every(({ tag, slugs }) =>
      jewel.tags.some(
        (group) => group.tag === tag && group.items.some((t) => slugs.includes(t.slug)),
      ),
    );
}

function toSlugs(value: string | string[] = []): string[] {
  return [value]
    .flat()
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean);
}
