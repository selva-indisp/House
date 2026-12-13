import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path('./src'),
      // Next.js handles this import itself; outside Next.js it needs its empty server version.
      'server-only': path('./node_modules/next/dist/compiled/server-only/empty.js'),
    },
  },
  test: { include: ['src/**/*.spec.ts'] },
});
