'use client';

import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { type Filters, type TagGroup, toQuery } from '@/lib/jewels';
import { type CategorySlug, categories, type Product } from '@/lib/products';
import { ProductCard } from './product-card';
import { SplitHeading } from './reveal';

const SORTS = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  rating: 'Top rated',
} as const;
type Sort = keyof typeof SORTS;

const EASE = [0.22, 1, 0.36, 1] as const;

export function ShopHero({ category }: { category?: CategorySlug }) {
  const current = categories.find((c) => c.slug === category);
  const pills = [{ slug: undefined, name: 'All' }, ...categories];

  return (
    <section className="relative overflow-hidden bg-mint-50">
      <div className="pattern-bg absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="container-x relative py-16 text-center sm:py-24">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="eyebrow"
        >
          {current ? current.tagline : 'The full collection'}
        </motion.p>
        <SplitHeading
          as="h1"
          immediate
          delay={0.1}
          text={current ? current.name : 'Shop all'}
          className="mt-4 font-display text-6xl text-forest-900 sm:text-8xl"
        />
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.35, ease: EASE }}
          className="mx-auto mt-5 max-w-xl text-muted"
        >
          {current
            ? current.description
            : 'Jewels, dresses and bags, handcrafted in small batches and finished with love.'}
        </motion.p>

        <LayoutGroup id="shop-pills">
          <nav
            aria-label="Categories"
            className="no-scrollbar mx-auto mt-10 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-ivory p-1.5 shadow-sm"
          >
            {pills.map((c) => {
              const active = c.slug === category;
              return (
                <Link
                  key={c.name}
                  href={c.slug ? `/shop/${c.slug}` : '/shop'}
                  aria-current={active ? 'page' : undefined}
                  className={`relative shrink-0 rounded-full px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-500 sm:px-7 ${
                    active ? 'text-ivory' : 'text-forest-900 hover:text-forest-600'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="shop-pill"
                      className="absolute inset-0 rounded-full bg-forest-900"
                      initial={false}
                    />
                  )}
                  <span className="relative">{c.name}</span>
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>
      </div>
    </section>
  );
}

export function ShopGrid({
  products,
  groups = [],
  selected = {},
}: {
  products: Product[];
  /** The filters to offer. `selected` holds the ones in the page address. */
  groups?: TagGroup[];
  selected?: Filters;
}) {
  const router = useRouter();
  const [sort, setSort] = useState<Sort>('featured');
  const [onSale, setOnSale] = useState(false);
  const [open, setOpen] = useState(Object.keys(selected).length > 0);
  // Choices show as pressed straight away, while the bff finds the matching pieces.
  const [pending, startTransition] = useTransition();
  const [chosen, setChosen] = useOptimistic(selected);
  const chosenCount = Object.values(chosen).flat().length;

  const apply = (filters: Filters) =>
    startTransition(() => {
      setChosen(filters);
      const query = toQuery(filters);
      router.push(query ? `?${query}` : window.location.pathname, { scroll: false });
    });

  const toggle = (tag: string, slug: string) => {
    const now = chosen[tag] ?? [];
    apply({
      ...chosen,
      [tag]: now.includes(slug) ? now.filter((s) => s !== slug) : [...now, slug],
    });
  };

  const rated = products.some((p) => p.rating !== undefined);
  const sorts = Object.entries(SORTS).filter(([k]) => k !== 'rating' || rated);

  const list = useMemo(() => {
    let l = [...products];
    if (onSale) l = l.filter((p) => p.mrp && p.mrp > p.price);
    if (sort === 'price-asc') l.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') l.sort((a, b) => b.price - a.price);
    if (sort === 'rating')
      l.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviews ?? 0) - (a.reviews ?? 0));
    return l;
  }, [products, sort, onSale]);

  return (
    <section className="container-x py-12 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-forest-900/10 pb-6">
        <p className="text-sm text-muted">
          <motion.span
            key={list.length}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="font-semibold text-forest-900"
          >
            {list.length}
          </motion.span>{' '}
          {list.length === 1 ? 'piece' : 'pieces'}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {groups.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className={`rounded-full border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors duration-500 ${
                chosenCount > 0
                  ? 'border-forest-900 bg-forest-900 text-ivory'
                  : 'border-forest-900/20 text-forest-900'
              }`}
            >
              Filter{chosenCount > 0 ? ` (${chosenCount})` : ''}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOnSale((v) => !v)}
            aria-pressed={onSale}
            className={`flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors duration-500 ${
              onSale
                ? 'border-forest-900 bg-forest-900 text-ivory'
                : 'border-forest-900/20 text-forest-900'
            }`}
          >
            <span
              className={`relative h-4 w-7 rounded-full transition-colors duration-500 ${onSale ? 'bg-gold' : 'bg-forest-900/20'}`}
            >
              <motion.span
                className="absolute top-0.5 size-3 rounded-full bg-ivory"
                animate={{ left: onSale ? 14 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            </span>
            On sale
          </button>
          <label className="relative">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="appearance-none rounded-full border border-forest-900/20 bg-transparent py-2.5 pl-4 pr-10 text-xs font-semibold uppercase tracking-[0.16em] text-forest-900 focus:outline-none focus-visible:border-forest-700"
            >
              {sorts.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-forest-900">
              ▾
            </span>
          </label>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="overflow-hidden border-b border-forest-900/10"
          >
            <div className="grid gap-x-8 gap-y-7 py-8 sm:grid-cols-2 lg:grid-cols-5">
              {groups.map(({ label, tag, items }) => (
                <fieldset key={tag}>
                  <legend className="text-sm font-semibold text-forest-900">{label}</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {items.map((item) => {
                      const on = chosen[tag]?.includes(item.slug) ?? false;
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(tag, item.slug)}
                          className={`rounded-full border px-4 py-2 text-sm transition-colors duration-300 ${
                            on
                              ? 'border-forest-900 bg-forest-900 text-ivory'
                              : 'border-forest-900/20 text-forest-900 hover:border-forest-900'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            {chosenCount > 0 && (
              <button
                type="button"
                onClick={() => apply({})}
                className="link-draw mb-8 text-sm font-semibold text-forest-900"
              >
                Clear all filters
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        layout
        aria-busy={pending}
        animate={{ opacity: pending ? 0.5 : 1 }}
        className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4"
      >
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => (
            <motion.div
              key={p.slug}
              layout
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.25 } }}
              transition={{ duration: 0.9, delay: Math.min(i, 8) * 0.06, ease: EASE }}
            >
              <ProductCard product={p} priority={i < 4} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {list.length === 0 && (
        <p className="py-24 text-center font-display text-3xl text-forest-900">
          {chosenCount > 0
            ? 'No pieces match these filters yet.'
            : 'Nothing on sale here right now. Check back soon!'}
        </p>
      )}
    </section>
  );
}
