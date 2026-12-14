import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module.js';
import { CONTENTFUL_CLIENT } from '../contentful/contentful.module.js';
import { setupDocs } from './docs.js';

const jewel = {
  sys: { id: 'id-1' },
  fields: {
    name: 'Haaram',
    price: 1000,
    quantity: 1,
    colour: 'Gold',
    shortLine: 'Short',
    description: 'Long',
    details: [],
  },
};
const user = { sys: { id: 'id-2' }, fields: { id: '1', name: 'A', email: 'a@example.com' } };

describe('docs', () => {
  let app: INestApplication;

  const start = async () => {
    const getEntries = async (query: { content_type: string }) => ({
      items: { jewel: [jewel], user: [user] }[query.content_type] ?? [],
    });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONTENTFUL_CLIENT)
      .useValue({ getEntries, withoutUnresolvableLinks: { getEntries } })
      .compile();
    app = moduleRef.createNestApplication();
    setupDocs(app);
    await app.init();
  };
  const get = (path: string) => request(app.getHttpServer()).get(path);
  const spec = async (): Promise<OpenAPIObject> => (await get('/openapi.json').expect(200)).body;

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  describe('on every environment', () => {
    beforeEach(start);

    it('serves the Scalar page without a key', async () => {
      const res = await get('/docs').expect(200).expect('content-type', /html/);
      expect(res.text).toContain('/openapi.json');
    });

    it('loads a pinned Scalar version as a module', async () => {
      const { text } = await get('/docs');
      expect(text).toMatch(
        /<script type="module">\s+import .+@scalar\/api-reference@\d+\.\d+\.\d+\//,
      );
    });

    it('still protects the endpoints themselves', async () => {
      await get('/jewels').expect(401);
    });

    it('describes every endpoint', async () => {
      const { paths } = await spec();
      expect(Object.keys(paths).sort()).toEqual([
        '/auth/google/finish',
        '/auth/google/start',
        '/auth/logout',
        '/auth/me',
        '/jewels',
        '/jewels/filters',
        '/jewels/{slug}',
        '/users',
      ]);
      const operations = Object.values(paths).flatMap(({ get, post }) =>
        [get, post].filter((operation) => operation !== undefined),
      );
      expect(operations).toHaveLength(8);
      for (const operation of operations) {
        expect(operation.summary).toBeTruthy();
        expect(operation.responses).toHaveProperty('401');
        // Starting a login is the only one that calls no other service.
        if (operation === paths['/auth/google/start'].post) continue;
        expect(operation.responses).toHaveProperty('502');
      }
    });

    it('says that requests need the x-api-key header', async () => {
      const { components, security } = await spec();
      expect(components?.securitySchemes?.['x-api-key']).toMatchObject({
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
      });
      expect(security).toEqual([{ 'x-api-key': [] }]);
    });

    it('never contains the key', async () => {
      expect(JSON.stringify(await spec())).not.toContain('test-key');
      expect((await get('/docs')).text).not.toContain('test-key');
    });

    it('lists the jewel filters', async () => {
      const { paths } = await spec();
      const names = paths['/jewels'].get?.parameters?.map((p) => 'name' in p && p.name);
      expect(names).toEqual(['category', 'finish', 'stone', 'style', 'occasion']);
    });

    it.each([
      ['/jewels', 'Jewel'],
      ['/users', 'User'],
    ])('documents exactly the fields %s returns', async (path, schema) => {
      const { components } = await spec();
      const documented = components?.schemas?.[schema];
      const [body] = (await get(path).set('x-api-key', 'test-key').expect(200)).body;
      expect(
        Object.keys(
          (documented && 'properties' in documented && documented.properties) || {},
        ).sort(),
      ).toEqual(Object.keys(body).sort());
    });
  });

  it('is available in production too', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    await start();
    await get('/docs').expect(200);
    await get('/openapi.json').expect(200);
    await get('/jewels').expect(401);
  });
});
