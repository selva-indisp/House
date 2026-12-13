import { describe, expect, it } from 'vitest';
import { type Jewel, parseFilters, type TagGroup, toProduct, toQuery } from './jewels';

const jewel: Jewel = {
  id: 'abc',
  slug: 'lotus-ring',
  name: 'Lotus Ring',
  category: { name: 'Rings', slug: 'rings' },
  price: 1199,
  offerPercent: 17,
  sellingPrice: 995,
  quantity: 3,
  badge: 'New',
  colour: 'Gold',
  sizes: [],
  photos: [],
  shortLine: 'A ring.',
  description: 'A longer line.',
  details: ['Brass'],
};

const groups: TagGroup[] = [
  {
    label: 'Category',
    tag: 'category',
    items: [
      { label: 'Rings', slug: 'rings' },
      { label: 'Chains', slug: 'chains' },
    ],
  },
  {
    label: 'Stone',
    tag: 'stone',
    items: [
      { label: 'Emerald', slug: 'emerald' },
      { label: 'Ruby', slug: 'ruby' },
    ],
  },
];

describe('toProduct', () => {
  it('shows the selling price, with the full price as the one crossed out', () => {
    expect(toProduct(jewel)).toMatchObject({ price: 995, mrp: 1199, offerPercent: 17 });
  });

  it('has no crossed-out price without an offer', () => {
    const p = toProduct({ ...jewel, offerPercent: null, sellingPrice: 1199 });
    expect(p.price).toBe(1199);
    expect(p.mrp).toBeUndefined();
  });

  it('keeps the stock, and leaves out empty sizes and a missing badge', () => {
    const p = toProduct({ ...jewel, quantity: 0, badge: null });
    expect(p.stock).toBe(0);
    expect(p.sizes).toBeUndefined();
    expect(p.badge).toBeUndefined();
  });

  it('uses every photo when there are photos, in order', () => {
    const photos = [
      { url: 'https://images.ctfassets.net/a.jpg', alt: 'Front', width: 1, height: 1 },
      { url: 'https://images.ctfassets.net/b.jpg', alt: 'Side', width: 1, height: 1 },
    ];
    expect(toProduct({ ...jewel, photos }).images).toEqual([
      { src: 'https://images.ctfassets.net/a.jpg', alt: 'Front' },
      { src: 'https://images.ctfassets.net/b.jpg', alt: 'Side' },
    ]);
  });

  it("uses the jewel's own artwork when it has no photos", () => {
    const srcs = toProduct({ ...jewel, slug: 'meenakshi-temple-haaram' }).images.map((i) => i.src);
    expect(srcs).toEqual([
      '/products/meenakshi-temple-haaram.svg',
      '/products/meenakshi-temple-haaram-alt.svg',
    ]);
  });

  it.each([
    ['rings', 'aadhya-emerald-ring'],
    ['necklaces', 'emerald-dew-choker'],
    ['chains', 'nila-sapphire-pendant'],
    ['bangles', 'kanchana-bangle-stack'],
    ['earrings', 'mayil-pearl-jhumkas'],
    ['anklets', 'meenakshi-temple-haaram'],
  ])('uses the %s default for a new jewel without photos', (slug, artwork) => {
    const p = toProduct({ ...jewel, category: { name: slug, slug } });
    expect(p.images[0]).toEqual({ src: `/products/${artwork}.svg`, alt: 'Lotus Ring' });
  });

  it('still has a default image when the category is missing', () => {
    expect(toProduct({ ...jewel, category: null }).images[0].src).toBe(
      '/products/meenakshi-temple-haaram.svg',
    );
  });
});

describe('filters in the page address', () => {
  it('reads comma-separated and repeated values', () => {
    expect(parseFilters({ stone: 'ruby,emerald', category: ['rings', 'chains'] }, groups)).toEqual({
      category: ['rings', 'chains'],
      stone: ['emerald', 'ruby'],
    });
  });

  it('ignores filters and values the bff does not offer', () => {
    expect(parseFilters({ stone: 'plastic', utm_source: 'mail', category: '' }, groups)).toEqual(
      {},
    );
  });

  it('writes the same query whatever order things were chosen in', () => {
    const query = toQuery(parseFilters({ stone: 'ruby,emerald', category: 'rings' }, groups));
    expect(query).toBe('category=rings&stone=emerald,ruby');
    expect(toQuery({})).toBe('');
  });
});
