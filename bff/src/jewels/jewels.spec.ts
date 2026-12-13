import { type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module.js';
import { CONTENTFUL_CLIENT } from '../contentful/contentful.module.js';

const getEntries = vi.fn();

const entry = (id: string, fields: Record<string, unknown>) => ({
  sys: { id, type: 'Entry' },
  metadata: { tags: [] },
  fields,
});
const tag = (label: string, slug: string) => entry(`id-${slug}`, { label, slug });
const category = (name: string, slug: string, displayOrder?: number) =>
  entry(`id-${slug}`, { name, slug, displayOrder });

const necklaces = category('Necklaces', 'necklaces', 2);
const rings = category('Rings', 'rings', 1);
const pearl = tag('Pearl', 'pearl');
const ruby = tag('Ruby', 'ruby');
const bridal = tag('Bridal', 'bridal');
const everyday = tag('Everyday', 'everyday');

const jewel = (id: string, fields: Record<string, unknown> = {}) =>
  entry(`id-${id}`, {
    name: id,
    slug: id,
    category: necklaces,
    price: 1000,
    quantity: 3,
    colour: 'Gold',
    shortLine: 'Short',
    description: 'Long',
    details: ['Brass'],
    ...fields,
  });

describe('jewels', () => {
  let app: INestApplication;
  let content: Record<string, unknown[]>;

  beforeEach(async () => {
    content = {};
    getEntries.mockReset().mockImplementation(async (query: { content_type: string }) => ({
      items: content[query.content_type] ?? [],
    }));
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONTENTFUL_CLIENT)
      .useValue({ getEntries, withoutUnresolvableLinks: { getEntries } })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path).set('x-api-key', 'test-key');
  const slugs = async (path: string) =>
    (await get(path).expect(200)).body.map((j: { slug: string }) => j.slug);

  it.each([
    '/jewels',
    '/jewels/filters',
    '/jewels/haaram',
  ])('requires a key for %s', async (path) => {
    await request(app.getHttpServer()).get(path).expect(401);
  });

  describe('GET /jewels', () => {
    it('returns a complete jewel in a Contentful-free shape', async () => {
      content.jewel = [
        jewel('haaram', {
          name: 'Haaram',
          price: 5299,
          offerPercent: 15,
          badge: 'Bestseller',
          sizes: ['2.4'],
          stones: [ruby, pearl],
          occasions: [bridal],
          photos: [
            {
              fields: {
                title: 'IMG_001',
                description: 'Haaram on a stand',
                file: {
                  url: '//images.ctfassets.net/a.jpg',
                  details: { image: { width: 800, height: 1000 } },
                },
              },
            },
          ],
        }),
      ];

      const res = await get('/jewels').expect(200);

      expect(res.body).toEqual([
        {
          id: 'id-haaram',
          slug: 'haaram',
          name: 'Haaram',
          category: { name: 'Necklaces', slug: 'necklaces' },
          price: 5299,
          offerPercent: 15,
          sellingPrice: 4504,
          quantity: 3,
          badge: 'Bestseller',
          colour: 'Gold',
          sizes: ['2.4'],
          photos: [
            {
              url: 'https://images.ctfassets.net/a.jpg',
              alt: 'Haaram on a stand',
              width: 800,
              height: 1000,
            },
          ],
          tags: [
            {
              label: 'Stone',
              tag: 'stone',
              items: [
                { label: 'Ruby', slug: 'ruby' },
                { label: 'Pearl', slug: 'pearl' },
              ],
            },
            { label: 'Occasion', tag: 'occasion', items: [{ label: 'Bridal', slug: 'bridal' }] },
          ],
          shortLine: 'Short',
          description: 'Long',
          details: ['Brass'],
        },
      ]);
    });

    it('fills in blank optional fields', async () => {
      content.jewel = [jewel('plain', { slug: undefined, category: undefined })];

      const [body] = (await get('/jewels').expect(200)).body;

      expect(body).toMatchObject({
        slug: 'id-plain',
        category: null,
        offerPercent: null,
        sellingPrice: 1000,
        badge: null,
        sizes: [],
        photos: [],
        tags: [],
      });
    });

    it('uses the jewel name when a photo has no description', async () => {
      content.jewel = [
        jewel('ring', { photos: [{ fields: { title: 'IMG_1', file: { url: '//x/a.jpg' } } }] }),
      ];

      const [body] = (await get('/jewels').expect(200)).body;

      expect(body.photos).toEqual([
        { url: 'https://x/a.jpg', alt: 'ring', width: null, height: null },
      ]);
    });

    describe('filters', () => {
      beforeEach(() => {
        content.jewel = [
          jewel('ruby-bridal', { stones: [ruby], occasions: [bridal] }),
          jewel('pearl-bridal', { stones: [pearl], occasions: [bridal] }),
          jewel('pearl-everyday', { stones: [pearl], occasions: [everyday] }),
          jewel('pearl-ring', { stones: [pearl], occasions: [bridal], category: rings }),
          jewel('untagged'),
        ];
      });

      it('filters by category', async () => {
        expect(await slugs('/jewels?category=rings')).toEqual(['pearl-ring']);
      });

      it('matches any value within one type', async () => {
        expect(await slugs('/jewels?stone=pearl,ruby')).toEqual([
          'ruby-bridal',
          'pearl-bridal',
          'pearl-everyday',
          'pearl-ring',
        ]);
      });

      it('needs a match in every type used', async () => {
        expect(await slugs('/jewels?category=necklaces&stone=pearl,ruby&occasion=bridal')).toEqual([
          'ruby-bridal',
          'pearl-bridal',
        ]);
      });

      it('accepts a repeated parameter', async () => {
        expect(await slugs('/jewels?occasion=everyday&occasion=bridal&stone=ruby')).toEqual([
          'ruby-bridal',
        ]);
      });

      it('ignores an empty filter', async () => {
        expect(await slugs('/jewels?stone=')).toHaveLength(5);
      });

      it('returns nothing for an unknown value', async () => {
        expect(await slugs('/jewels?stone=moonstone')).toEqual([]);
      });
    });

    it('returns 502 without leaking details when Contentful fails', async () => {
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      getEntries.mockRejectedValue(new Error('secret-detail'));

      const res = await get('/jewels').expect(502);

      expect(JSON.stringify(res.body)).not.toContain('secret-detail');
    });
  });

  describe('GET /jewels/:slug', () => {
    beforeEach(() => {
      content.jewel = [jewel('haaram'), jewel('no-slug', { slug: undefined })];
    });

    it('returns one jewel', async () => {
      const res = await get('/jewels/haaram').expect(200);
      expect(res.body.slug).toBe('haaram');
    });

    it('finds a jewel without a slug by its Contentful ID', async () => {
      const res = await get('/jewels/id-no-slug').expect(200);
      expect(res.body.name).toBe('no-slug');
    });

    it('returns 404 when there is no such jewel', async () => {
      await get('/jewels/missing').expect(404);
    });
  });

  describe('GET /jewels/filters', () => {
    it('lists categories first, in display order, then each tag type by label', async () => {
      content.jewelCategory = [category('Anklets', 'anklets'), necklaces, rings];
      content.stone = [ruby, pearl];
      content.occasion = [bridal];

      const res = await get('/jewels/filters').expect(200);

      expect(res.body).toEqual({
        tags: [
          {
            label: 'Category',
            tag: 'category',
            items: [
              { label: 'Rings', slug: 'rings' },
              { label: 'Necklaces', slug: 'necklaces' },
              { label: 'Anklets', slug: 'anklets' },
            ],
          },
          {
            label: 'Stone',
            tag: 'stone',
            items: [
              { label: 'Pearl', slug: 'pearl' },
              { label: 'Ruby', slug: 'ruby' },
            ],
          },
          { label: 'Occasion', tag: 'occasion', items: [{ label: 'Bridal', slug: 'bridal' }] },
        ],
      });
    });
  });
});
