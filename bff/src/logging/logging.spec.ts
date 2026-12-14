import { type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module.js';
import { CONTENTFUL_CLIENT } from '../contentful/contentful.module.js';

describe('logs', () => {
  let app: INestApplication;
  let lines: string[];
  const getEntries = vi.fn();

  beforeEach(async () => {
    getEntries.mockReset().mockResolvedValue({ items: [] });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONTENTFUL_CLIENT)
      .useValue({ getEntries, withoutUnresolvableLinks: { getEntries } })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    lines = [];
    const keep = (line: unknown) => void lines.push(String(line));
    vi.spyOn(Logger.prototype, 'log').mockImplementation(keep);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(keep);
  });

  afterEach(async () => {
    await app.close();
    vi.restoreAllMocks();
  });

  const call = (method: 'get', path: string) =>
    request(app.getHttpServer())[method](path).set('x-api-key', 'test-key');
  /** The lines without their request ID, and with every duration as "N ms". */
  const steps = () => lines.map((l) => l.replace(/^\[\w+\] /, '').replace(/\d+ ms/, 'N ms'));

  it('gives the lines of one request the same ID, and other requests another', async () => {
    const idOf = (line: string) => line.match(/^\[(\w+)\]/)?.[1];
    await call('get', '/users');
    const first = new Set(lines.map(idOf));
    lines = [];
    await call('get', '/');
    expect(first.size).toBe(1);
    expect([...first][0]).toBeTruthy();
    expect(idOf(lines[0])).not.toBe([...first][0]);
  });

  it('logs requests without a key', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);
    expect(steps()).toEqual(['Request GET /users', 'Response GET /users 401 in N ms']);
  });

  it('logs reads from Contentful, without the customers in them', async () => {
    getEntries.mockResolvedValue({
      items: [{ sys: { id: 'x' }, fields: { name: 'Asha', email: 'asha@example.com' } }],
    });
    await call('get', '/users').expect(200);
    expect(steps()).toEqual([
      'Request GET /users',
      'Calling Contentful users',
      'Contentful users answered in N ms {"items":1}',
      'Response GET /users 200 in N ms [1 items]',
    ]);
  });

  it('logs a Contentful failure with its duration', async () => {
    getEntries.mockRejectedValue(new Error('down'));
    await call('get', '/users').expect(502);
    expect(steps()).toContain('Contentful users failed in N ms {"error":"Error"}');
  });
});
