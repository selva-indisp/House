const REQUIRED = ['BFF_API_KEY', 'CONTENTFUL_SPACE_ID', 'CONTENTFUL_DELIVERY_TOKEN'] as const;

const isBlank = (value: unknown) => typeof value !== 'string' || value.trim() === '';

/** Stops the app at startup, naming what is missing, instead of failing on the first request. */
export function validateEnv(env: Record<string, unknown>) {
  const missing = REQUIRED.filter((name) => isBlank(env[name]));
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variables: ${missing.join(', ')}. Set them in bff/.env locally, or in the project's environment variables on Vercel.`,
    );
  }
  return {
    ...env,
    CONTENTFUL_ENVIRONMENT: isBlank(env.CONTENTFUL_ENVIRONMENT)
      ? 'master'
      : env.CONTENTFUL_ENVIRONMENT,
  };
}
