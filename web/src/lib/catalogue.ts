import 'server-only';
import { cacheLife } from 'next/cache';
import { readBff } from './bff';
import { type Jewel, type TagGroup, toProduct } from './jewels';
import { dressesAndBags, type Product } from './products';

// Changes in Contentful show up within about a minute. If the bff is down, pages that are already
// published keep their last content.
const LIFE = { stale: 60, revalidate: 60, expire: 60 * 60 * 24 * 30 };

/** Jewels, newest first. `query` comes from toQuery(). */
export async function getJewels(query = ''): Promise<Product[]> {
  'use cache';
  cacheLife(LIFE);
  const jewels = await readBff<Jewel[]>(`/jewels${query && `?${query}`}`);
  return jewels.map(toProduct);
}

export async function getJewelFilters(): Promise<TagGroup[]> {
  'use cache';
  cacheLife(LIFE);
  return (await readBff<{ tags: TagGroup[] }>('/jewels/filters')).tags;
}

/** Everything in the shop: jewels from the bff, dresses and bags from this repo for now. */
export async function getProducts(): Promise<Product[]> {
  return [...(await getJewels()), ...dressesAndBags];
}
