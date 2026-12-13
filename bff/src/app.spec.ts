import { type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';
import { CONTENTFUL_CLIENT } from './contentful/contentful.module.js';

// Only the network edge is faked: routing, the guard, the service and error handling are real.
const getEntries = vi.fn();

const entry = (fields: Record<string, unknown>) => ({
  sys: { id: 'contentful-entry-id', type: 'Entry' },
  metadata: { tags: [] },
  fields,
});

describe('bff', () => {
  let app: INestApplication;

  beforeEach(async () => {
    getEntries.mockReset().mockResolvedValue({ items: [] });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONTENTFUL_CLIENT)
      .useValue({ getEntries })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  const get = (path: string, key?: string) => {
    const req = request(app.getHttpServer()).get(path);
    return key === undefined ? req : req.set('x-api-key', key);
  };

  describe('x-api-key', () => {
    it.each(['/', '/users'])('rejects %s without a key', async (path) => {
      await get(path).expect(401);
      expect(getEntries).not.toHaveBeenCalled();
    });

    it.each(['wrong-key', 'test-key-and-more', 'test', ''])('rejects the key "%s"', async (key) => {
      await get('/users', key).expect(401);
      expect(getEntries).not.toHaveBeenCalled();
    });

    it.each(['/', '/users'])('allows %s with the right key', async (path) => {
      await get(path, 'test-key').expect(200);
    });
  });

  describe('GET /users', () => {
    it('returns only the four user fields', async () => {
      getEntries.mockResolvedValue({
        items: [
          entry({
            id: 'meena',
            name: 'Meena',
            email: 'meena@example.com',
            isVerified: true,
            internalNote: 'not for web',
          }),
        ],
      });

      const res = await get('/users', 'test-key').expect(200);

      expect(res.body).toEqual([
        { id: 'meena', name: 'Meena', email: 'meena@example.com', isVerified: true },
      ]);
    });

    it('treats a user without isVerified as not verified', async () => {
      getEntries.mockResolvedValue({
        items: [entry({ id: 'arun', name: 'Arun', email: 'arun@example.com' })],
      });

      const res = await get('/users', 'test-key').expect(200);

      expect(res.body[0].isVerified).toBe(false);
    });

    it('asks Contentful for up to 100 users sorted by name', async () => {
      await get('/users', 'test-key').expect(200);

      expect(getEntries).toHaveBeenCalledWith({
        content_type: 'user',
        order: ['fields.name'],
        limit: 100,
      });
    });

    it('returns 502 without leaking details when Contentful fails', async () => {
      const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      getEntries.mockRejectedValue(new Error('AccessTokenInvalid: secret-detail'));

      const res = await get('/users', 'test-key').expect(502);

      expect(JSON.stringify(res.body)).not.toContain('secret-detail');
      expect(log).toHaveBeenCalledWith(expect.stringContaining('secret-detail'));
    });
  });
});
