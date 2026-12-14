import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    // Tests don't read bff/.env (see AppModule), so they get made-up values here.
    env: {
      BFF_API_KEY: 'test-key',
      CONTENTFUL_SPACE_ID: 'test-space',
      CONTENTFUL_ENVIRONMENT: 'test-env',
      CONTENTFUL_DELIVERY_TOKEN: 'test-token',
    },
  },
});
