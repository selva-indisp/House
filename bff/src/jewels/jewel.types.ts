import { ApiProperty } from '@nestjs/swagger';
import type { EntryFieldTypes } from 'contentful';

/**
 * Every tag type: its Contentful content type, the heading to show for it, and the jewel field
 * that links to it.
 * A new line here adds the type to responses and filters. The typecheck then asks for its docs example.
 */
export const TAGS = {
  finish: { label: 'Finish', field: 'finishes' },
  stone: { label: 'Stone', field: 'stones' },
  style: { label: 'Style', field: 'styles' },
  occasion: { label: 'Occasion', field: 'occasions' },
} as const;
export type TagType = keyof typeof TAGS;
export const TAG_TYPES = Object.keys(TAGS) as TagType[];

export type FilterKey = 'category' | TagType;
export const FILTER_KEYS: FilterKey[] = ['category', ...TAG_TYPES];

// What Contentful stores.

export type TagSkeleton<Id extends TagType = TagType> = {
  contentTypeId: Id;
  fields: { label: EntryFieldTypes.Symbol; slug: EntryFieldTypes.Symbol };
};

export type JewelCategorySkeleton = {
  contentTypeId: 'jewelCategory';
  fields: {
    name: EntryFieldTypes.Symbol;
    slug: EntryFieldTypes.Symbol;
    tagline?: EntryFieldTypes.Symbol;
    description?: EntryFieldTypes.Text;
    displayOrder?: EntryFieldTypes.Integer;
  };
};

type TagLinks = {
  [Id in TagType as (typeof TAGS)[Id]['field']]?: EntryFieldTypes.Array<
    EntryFieldTypes.EntryLink<TagSkeleton<Id>>
  >;
};

export type JewelSkeleton = {
  contentTypeId: 'jewel';
  fields: {
    name: EntryFieldTypes.Symbol;
    slug?: EntryFieldTypes.Symbol;
    category: EntryFieldTypes.EntryLink<JewelCategorySkeleton>;
    price: EntryFieldTypes.Integer;
    offerPercent?: EntryFieldTypes.Integer;
    quantity: EntryFieldTypes.Integer;
    photos?: EntryFieldTypes.Array<EntryFieldTypes.AssetLink>;
    badge?: EntryFieldTypes.Symbol<Badge>;
    colour: EntryFieldTypes.Symbol;
    sizes?: EntryFieldTypes.Array<EntryFieldTypes.Symbol>;
    shortLine: EntryFieldTypes.Symbol;
    description: EntryFieldTypes.Text;
    details: EntryFieldTypes.Array<EntryFieldTypes.Symbol>;
  } & TagLinks;
};

// What the bff sends.

export type Badge = 'New' | 'Bestseller' | 'Limited';

export class Tag {
  @ApiProperty({ example: 'Pearl' })
  label: string;

  @ApiProperty({ example: 'pearl', description: 'The value to filter by.' })
  slug: string;
}

export class TagGroup {
  @ApiProperty({ example: 'Stone', description: 'The heading to show.' })
  label: string;

  @ApiProperty({ enum: FILTER_KEYS, example: 'stone', description: 'Also the filter name.' })
  tag: FilterKey;

  @ApiProperty({ type: [Tag] })
  items: Tag[];
}

export class Photo {
  @ApiProperty({ example: 'https://images.ctfassets.net/space/id/haaram.jpg' })
  url: string;

  @ApiProperty({ example: 'Temple haaram on a stand' })
  alt: string;

  @ApiProperty({ type: Number, nullable: true, example: 1600 })
  width: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2000 })
  height: number | null;
}

export class JewelCategory {
  @ApiProperty({ example: 'Necklaces' })
  name: string;

  @ApiProperty({ example: 'necklaces' })
  slug: string;
}

export class Jewel {
  @ApiProperty({ example: '2A05QZlA6AplDdSxO3UFdT', description: 'Contentful ID.' })
  id: string;

  @ApiProperty({
    example: 'meenakshi-temple-haaram',
    description: 'Used in the page address. Same as the ID when no slug was entered.',
  })
  slug: string;

  @ApiProperty({ example: 'Meenakshi Temple Haaram' })
  name: string;

  @ApiProperty({
    type: JewelCategory,
    nullable: true,
    description: "Null when the category isn't published.",
  })
  category: JewelCategory | null;

  @ApiProperty({ example: 5299, description: 'Full price in rupees, before any offer.' })
  price: number;

  @ApiProperty({ type: Number, nullable: true, example: 15, description: 'Null without an offer.' })
  offerPercent: number | null;

  @ApiProperty({ example: 4504, description: 'What the customer pays, in whole rupees.' })
  sellingPrice: number;

  @ApiProperty({ example: 10, description: 'Pieces in stock across all sizes. 0 is sold out.' })
  quantity: number;

  @ApiProperty({ enum: ['New', 'Bestseller', 'Limited'], nullable: true, example: 'Bestseller' })
  badge: Badge | null;

  @ApiProperty({ example: 'Antique gold' })
  colour: string;

  @ApiProperty({ type: [String], example: ['2.4', '2.6'], description: 'Empty without sizes.' })
  sizes: string[];

  @ApiProperty({
    type: [Photo],
    description: 'The first is the main photo. Empty when web should show its default image.',
  })
  photos: Photo[];

  @ApiProperty({ type: [TagGroup], description: 'Only the types this jewel has tags for.' })
  tags: TagGroup[];

  @ApiProperty({ example: 'A long temple necklace for the big day.' })
  shortLine: string;

  @ApiProperty({ example: 'Handcrafted in the temple tradition, with rubies and pearls.' })
  description: string;

  @ApiProperty({ type: [String], example: ['Gold-plated brass', 'Adjustable cord'] })
  details: string[];
}

export class FilterOptions {
  @ApiProperty({
    type: [TagGroup],
    description: 'Categories first, in their display order, then each tag type that has tags.',
  })
  tags: TagGroup[];
}

/** Raw query values: "pearl,ruby", or an array when a parameter is repeated. */
export type JewelQuery = Partial<Record<FilterKey, string | string[]>>;
