import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ShopGrid, ShopHero } from '@/components/shop-view';
import { getJewelFilters, getJewels } from '@/lib/catalogue';
import { parseFilters, type TagGroup, toQuery } from '@/lib/jewels';
import { categories, dressesAndBags, getCategory, type Product } from '@/lib/products';

type Props = PageProps<'/shop/[category]'>;

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCategory((await params).category);
  return c ? { title: c.name, description: c.description } : {};
}

export default function CategoryPage({ params, searchParams }: Props) {
  // Every category is prerendered via generateStaticParams, so this boundary never shows in practice.
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      {params.then(({ category }) => (
        <CategoryContent slug={category} searchParams={searchParams} />
      ))}
    </Suspense>
  );
}

function CategoryContent({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams: Props['searchParams'];
}) {
  const c = getCategory(slug);
  if (!c) notFound();
  return (
    <>
      <ShopHero category={c.slug} />
      {c.slug === 'jewels' ? (
        <Jewels searchParams={searchParams} />
      ) : (
        <ShopGrid products={dressesAndBags.filter((p) => p.category === c.slug)} />
      )}
    </>
  );
}

async function Jewels({ searchParams }: Pick<Props, 'searchParams'>) {
  const [jewels, groups] = await Promise.all([getJewels(), getJewelFilters()]);
  // The filters are only known once someone visits, so the prerendered page holds every jewel.
  return (
    <Suspense fallback={<ShopGrid products={jewels} groups={groups} />}>
      <FilteredJewels jewels={jewels} groups={groups} searchParams={searchParams} />
    </Suspense>
  );
}

async function FilteredJewels({
  jewels,
  groups,
  searchParams,
}: {
  jewels: Product[];
  groups: TagGroup[];
  searchParams: Props['searchParams'];
}) {
  const selected = parseFilters(await searchParams, groups);
  const query = toQuery(selected);
  return (
    <ShopGrid
      products={query ? await getJewels(query) : jewels}
      groups={groups}
      selected={selected}
    />
  );
}
