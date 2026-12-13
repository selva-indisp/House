'use client';

import { useEffect } from 'react';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <section className="container-x flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
      <h1 className="font-display text-5xl text-forest-900 sm:text-6xl">
        We couldn’t load this page
      </h1>
      <p className="mt-5 max-w-md text-muted">
        Something went wrong on our side. Your bag and wishlist are safe.
      </p>
      <button type="button" onClick={() => retry()} className="btn btn-primary mt-10">
        Try again
      </button>
    </section>
  );
}
