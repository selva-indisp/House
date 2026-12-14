import { createHash } from 'node:crypto';
import { type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module.js';

const CALLBACK = 'https://shop.example.com/auth/callback';
const FINISH = { code: 'code-1', verifier: 'verifier-1', callbackUrl: CALLBACK };
const USER = { id: 'customer-1', name: 'Asha', email: 'asha@example.com', phone: null };
const DAY = 24 * 60 * 60 * 1000;

const claims = {
  sub: USER.id,
  aud: 'client-1',
  token_use: 'id',
  name: USER.name,
  email: USER.email,
};
const idToken = `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

// Only Cognito's answers are faked: routing, the guard, checks and logs are real.
describe('login', () => {
  let app: INestApplication;
  let lines: string[];
  const fetch = vi.fn<typeof globalThis.fetch>();

  beforeEach(async () => {
    vi.stubEnv('COGNITO_DOMAIN', 'https://login.example.com');
    vi.stubEnv('COGNITO_CLIENT_ID', 'client-1');
    vi.stubEnv('COGNITO_CLIENT_SECRET', 'secret-1');
    fetch
      .mockReset()
      .mockImplementation(async () =>
        Response.json({ id_token: idToken, refresh_token: 'refresh-1' }),
      );
    vi.stubGlobal('fetch', fetch);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    lines = [];
    const keep = (line: unknown) => void lines.push(String(line));
    vi.spyOn(Logger.prototype, 'log').mockImplementation(keep);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(keep);
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const server = () => request(app.getHttpServer());
  const post = (path: string, body?: object) =>
    server().post(path).set('x-api-key', 'test-key').send(body);
  const me = () => server().get('/auth/me').set('x-api-key', 'test-key');

  it('starts a login that only the holder of the verifier can finish', async () => {
    const { body } = await post('/auth/google/start', { callbackUrl: CALLBACK }).expect(200);
    const query = new URL(body.url).searchParams;
    expect(Object.keys(body).sort()).toEqual(['state', 'url', 'verifier']);
    expect(query.get('redirect_uri')).toBe(CALLBACK);
    expect(query.get('state')).toBe(body.state);
    expect(query.get('code_challenge')).toBe(
      createHash('sha256').update(body.verifier).digest('base64url'),
    );
    expect(body.url).not.toContain(body.verifier);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('never repeats a state or verifier', async () => {
    const [a, b] = await Promise.all(
      [1, 2].map(() => post('/auth/google/start', { callbackUrl: CALLBACK })),
    );
    expect(a.body.state).not.toBe(b.body.state);
    expect(a.body.verifier).not.toBe(b.body.verifier);
    expect(a.body.state).toHaveLength(43);
    expect(a.body.verifier).toHaveLength(43);
  });

  it('finishes a login with a session of 14 days', async () => {
    const { body } = await post('/auth/google/finish', FINISH).expect(200);
    expect(body).toEqual({ session: 'refresh-1', expiresAt: expect.any(String), user: USER });
    expect(Math.abs(Date.parse(body.expiresAt) - Date.now() - 14 * DAY)).toBeLessThan(10_000);
  });

  it('returns the customer of a session', async () => {
    const { body } = await me().set('authorization', 'Bearer refresh-1').expect(200);
    expect(body).toEqual(USER);
  });

  it('logs out', async () => {
    fetch.mockResolvedValue(new Response(null, { status: 200 }));
    const res = await post('/auth/logout').set('authorization', 'Bearer refresh-1').expect(204);
    expect(res.body).toEqual({});
    expect(fetch).toHaveBeenCalledOnce();
  });

  it.each([
    undefined,
    'refresh-1',
    'Basic refresh-1',
    'Bearer ',
    `Bearer ${'a'.repeat(4097)}`,
  ])('treats the authorization header %s as logged out', async (header) => {
    const withHeader = (req: request.Test) => (header ? req.set('authorization', header) : req);
    const expired = { statusCode: 401, message: expect.any(String), code: 'session_expired' };
    expect((await withHeader(me()).expect(401)).body).toEqual(expired);
    expect((await withHeader(post('/auth/logout')).expect(401)).body).toEqual(expired);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each<[string, string, object | undefined]>([
    ['start', 'nothing', undefined],
    ['start', 'a callback that is not text', { callbackUrl: 1 }],
    ['start', 'a callback that is not an address', { callbackUrl: 'nonsense' }],
    ['start', 'a callback without https', { callbackUrl: 'http://shop.example.com/' }],
    ['start', 'a callback that is a script', { callbackUrl: 'javascript:alert(1)' }],
    ['start', 'a long callback', { callbackUrl: `https://a.example.com/${'a'.repeat(500)}` }],
    ['finish', 'nothing', undefined],
    ['finish', 'no code', { ...FINISH, code: undefined }],
    ['finish', 'an empty verifier', { ...FINISH, verifier: '' }],
    ['finish', 'a code that is not text', { ...FINISH, code: ['code-1'] }],
    ['finish', 'a long code', { ...FINISH, code: 'a'.repeat(2049) }],
    ['finish', 'a callback without https', { ...FINISH, callbackUrl: 'http://shop.example.com/' }],
  ])('refuses %s with %s', async (step, _, body) => {
    const res = await post(`/auth/google/${step}`, body).expect(400);
    expect(res.body.code).toBe('invalid_request');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('allows a callback on this computer, for development', async () => {
    const callbackUrl = 'http://localhost:3000/auth/callback';
    await post('/auth/google/start', { callbackUrl }).expect(200);
  });

  it('passes on why Cognito refused', async () => {
    fetch.mockImplementation(async () =>
      Response.json({ error: 'invalid_grant' }, { status: 400 }),
    );
    expect((await post('/auth/google/finish', FINISH).expect(400)).body.code).toBe('code_expired');
    const res = await me().set('authorization', 'Bearer refresh-1').expect(401);
    expect(res.body.code).toBe('session_expired');
  });

  it.each([
    ['post', '/auth/google/start'],
    ['post', '/auth/google/finish'],
    ['get', '/auth/me'],
    ['post', '/auth/logout'],
  ] as const)('protects %s %s with the key', async (method, path) => {
    const res = await server()[method](path).set('authorization', 'Bearer refresh-1').expect(401);
    expect(res.body.code).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps codes, sessions and customers out of the logs', async () => {
    const start = await post('/auth/google/start', { callbackUrl: CALLBACK });
    await post('/auth/google/finish', FINISH);
    await me().set('authorization', 'Bearer refresh-1');
    await post('/auth/logout').set('authorization', 'Bearer refresh-1');
    const log = lines.join('\n');
    expect(log).toContain('Calling Cognito token');
    expect(log).toContain('Cognito revoke answered');
    const secrets = [start.body.state, start.body.verifier, 'code-1', 'verifier-1', 'refresh-1'];
    for (const secret of [...secrets, 'secret-1', idToken, 'Asha', 'asha@example.com']) {
      expect(log).not.toContain(secret);
    }
  });

  it('logs the kind of error when Cognito refuses our set-up', async () => {
    fetch.mockResolvedValue(Response.json({ error: 'invalid_client' }, { status: 400 }));
    await post('/auth/google/finish', FINISH).expect(502);
    expect(lines.join('\n')).toContain('{"error":"invalid_client"}');
  });
});

describe('login that is not set up', () => {
  it('answers 503 while the rest keeps working', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const server = request(app.getHttpServer());
    const res = await server
      .post('/auth/google/start')
      .set('x-api-key', 'test-key')
      .send({ callbackUrl: CALLBACK })
      .expect(503);
    expect(res.body.code).toBe('login_unavailable');
    await server.get('/').set('x-api-key', 'test-key').expect(200);
    await app.close();
    vi.restoreAllMocks();
  });
});
