import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const complete = {
  BFF_API_KEY: 'key',
  CONTENTFUL_SPACE_ID: 'space',
  CONTENTFUL_DELIVERY_TOKEN: 'token',
};

describe('validateEnv', () => {
  it('names every missing or blank variable', () => {
    expect(() => validateEnv({ ...complete, BFF_API_KEY: undefined })).toThrow('BFF_API_KEY');
    expect(() => validateEnv({ CONTENTFUL_SPACE_ID: 'space', BFF_API_KEY: '  ' })).toThrow(
      'BFF_API_KEY, CONTENTFUL_DELIVERY_TOKEN',
    );
  });

  it('defaults the Contentful environment to master', () => {
    expect(validateEnv(complete).CONTENTFUL_ENVIRONMENT).toBe('master');
    expect(validateEnv({ ...complete, CONTENTFUL_ENVIRONMENT: '' }).CONTENTFUL_ENVIRONMENT).toBe(
      'master',
    );
  });

  it('keeps an explicit Contentful environment', () => {
    expect(
      validateEnv({ ...complete, CONTENTFUL_ENVIRONMENT: 'staging' }).CONTENTFUL_ENVIRONMENT,
    ).toBe('staging');
  });
});
