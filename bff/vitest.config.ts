import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    // Real environment variables win over .env, so tests never use the values in bff/.env.
    env: {
      BFF_API_KEY: 'test-key',
      CONTENTFUL_SPACE_ID: 'test-space',
      CONTENTFUL_ENVIRONMENT: 'test-env',
      CONTENTFUL_DELIVERY_TOKEN: 'test-token',
    },
  },
});
