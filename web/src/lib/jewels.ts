import { type Product, type ProductImage, productImage } from './products';

// What the bff sends. See its docs at /docs.

export type TagGroup = {
  label: string;
  /** Also the filter name in the page address and in the bff request. */
  tag: string;
  items: { label: string; slug: string }[];
};

export type Jewel = {
  id: string;
  slug: string;
  name: string;
  category: { name: string; slug: string } | null;
  price: number;
  offerPercent: number | null;
  sellingPrice: number;
  quantity: number;
  badge: 'New' | 'Bestseller' | 'Limited' | null;
  colour: string;
  sizes: string[];
  /** In display order. Empty when the website should show its default artwork. */
  photos: { url: string; alt: string }[];
  shortLine: string;
  description: string;
  details: string[];
};

/** Jewels that have artwork of their own in public/products. */
const WITH_ARTWORK = new Set([
  'meenakshi-temple-haaram',
  'emerald-dew-choker',
  'nila-sapphire-pendant',
  'mayil-pearl-jhumkas',
  'kanchana-bangle-stack',
  'aadhya-emerald-ring',
]);

/** The artwork to show for any other jewel without photos, by category slug. */
const CATEGORY_ARTWORK = new Map([
  ['necklaces', 'emerald-dew-choker'],
  ['chains', 'nila-sapphire-pendant'],
  ['earrings', 'mayil-pearl-jhumkas'],
  ['bangles', 'kanchana-bangle-stack'],
  ['rings', 'aadhya-emerald-ring'],
]);
const DEFAULT_ARTWORK = 'meenakshi-temple-haaram';

export function toProduct(jewel: Jewel): Product {
  return {
    slug: jewel.slug,
    name: jewel.name,
    category: 'jewels',
    price: jewel.sellingPrice,
    mrp: jewel.offerPercent ? jewel.price : undefined,
    offerPercent: jewel.offerPercent ?? undefined,
    stock: jewel.quantity,
    badge: jewel.badge ?? undefined,
    colour: jewel.colour,
    short: jewel.shortLine,
    description: jewel.description,
    details: jewel.details,
    sizes: jewel.sizes.length > 0 ? jewel.sizes : undefined,
    images: toImages(jewel),
  };
}

function toImages({ slug, name, category, photos }: Jewel): ProductImage[] {
  if (photos.length > 0) return photos.map(({ url, alt }) => ({ src: url, alt }));
  const artwork = WITH_ARTWORK.has(slug)
    ? slug
    : (CATEGORY_ARTWORK.get(category?.slug ?? '') ?? DEFAULT_ARTWORK);
  return [productImage(artwork), productImage(artwork, true)].map((src) => ({ src, alt: name }));
}

/** The chosen slugs for each filter in use, such as { stone: ['emerald', 'pearl'] }. */
export type Filters = Record<string, string[]>;

/**
 * Reads the filters from the page address. Anything the bff doesn't offer is dropped, and the rest
 * follows the bff's order, so one set of choices always gives one query.
 */
export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  groups: TagGroup[],
): Filters {
  const filters: Filters = {};
  for (const { tag, items } of groups) {
    const asked = [params[tag] ?? []].flat().flatMap((v) => v.split(','));
    const slugs = items.map((i) => i.slug).filter((slug) => asked.includes(slug));
    if (slugs.length > 0) filters[tag] = slugs;
  }
  return filters;
}

/** The same format for the page address and the bff: "category=rings&stone=emerald,pearl". */
export function toQuery(filters: Filters): string {
  return Object.entries(filters)
    .filter(([, slugs]) => slugs.length > 0)
    .map(([tag, slugs]) => `${tag}=${slugs.map(encodeURIComponent).join(',')}`)
    .join('&');
}
