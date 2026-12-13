import type { Metadata } from 'next';
import { ShopGrid, ShopHero } from '@/components/shop-view';
import { getProducts } from '@/lib/catalogue';

export const metadata: Metadata = {
  title: 'Shop all',
  description: 'Handcrafted jewels, dresses and bags from House of AB.',
};

export default async function ShopPage() {
  return (
    <>
      <ShopHero />
      <ShopGrid products={await getProducts()} />
    </>
  );
}
