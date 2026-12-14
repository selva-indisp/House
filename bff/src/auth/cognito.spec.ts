import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cognito } from './cognito.js';

const SETTINGS = {
  COGNITO_DOMAIN: 'https://login.example.com',
  COGNITO_CLIENT_ID: 'client-1',
  COGNITO_CLIENT_SECRET: 'secret-1',
};
const CALLBACK = 'https://shop.example.com/auth/callback';
const CLAIMS = {
  sub: 'customer-1',
  aud: 'client-1',
  token_use: 'id',
  name: 'Asha',
  email: 'asha@example.com',
};

const idToken = (claims: object) =>
  `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
const answer = (status: number, body: unknown) => Response.json(body, { status });

describe('Cognito', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const cognito = (settings: object = SETTINGS) => new Cognito(new ConfigService(settings));
  const sent = () => {
    const [url, init] = fetch.mock.calls[0];
    return {
      url,
      method: init?.method,
      headers: Object.fromEntries(new Headers(init?.headers)),
      body: Object.fromEntries(new URLSearchParams(String(init?.body))),
    };
  };
  const headers = {
    authorization: `Basic ${Buffer.from('client-1:secret-1').toString('base64')}`,
    'content-type': 'application/x-www-form-urlencoded',
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', fetch.mockReset());
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('makes the address that starts a login', () => {
    const url = new URL(cognito().loginUrl(CALLBACK, 'state-1', 'challenge-1'));
    expect(url.origin + url.pathname).toBe('https://login.example.com/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'client-1',
      redirect_uri: CALLBACK,
      identity_provider: 'Google',
      scope: 'openid email profile',
      state: 'state-1',
      code_challenge: 'challenge-1',
      code_challenge_method: 'S256',
    });
  });

  it('swaps a login code for a session and the customer', async () => {
    fetch.mockResolvedValue(answer(200, { id_token: idToken(CLAIMS), refresh_token: 'refresh-1' }));
    expect(await cognito().swapCode('code-1', 'verifier-1', CALLBACK)).toEqual({
      refreshToken: 'refresh-1',
      customer: { id: 'customer-1', name: 'Asha', email: 'asha@example.com', phone: null },
    });
    expect(sent()).toEqual({
      url: 'https://login.example.com/oauth2/token',
      method: 'POST',
      headers,
      body: {
        grant_type: 'authorization_code',
        client_id: 'client-1',
        code: 'code-1',
        redirect_uri: CALLBACK,
        code_verifier: 'verifier-1',
      },
    });
  });

  it('reads the customer of a session', async () => {
    fetch.mockResolvedValue(answer(200, { id_token: idToken(CLAIMS) }));
    expect(await cognito().customer('refresh-1')).toMatchObject({ id: 'customer-1', name: 'Asha' });
    expect(sent()).toEqual({
      url: 'https://login.example.com/oauth2/token',
      method: 'POST',
      headers,
      body: { grant_type: 'refresh_token', client_id: 'client-1', refresh_token: 'refresh-1' },
    });
  });

  it('allows a customer without a name or email', async () => {
    const { name: _, email: __, ...claims } = CLAIMS;
    fetch.mockResolvedValue(answer(200, { id_token: idToken(claims) }));
    expect(await cognito().customer('refresh-1')).toEqual({
      id: 'customer-1',
      name: null,
      email: null,
      phone: null,
    });
  });

  it('keeps names in other scripts readable', async () => {
    fetch.mockResolvedValue(answer(200, { id_token: idToken({ ...CLAIMS, name: 'ஆஷா' }) }));
    expect((await cognito().customer('refresh-1')).name).toBe('ஆஷா');
  });

  it('cancels a session', async () => {
    fetch.mockResolvedValue(new Response(null, { status: 200 }));
    await expect(cognito().revoke('refresh-1')).resolves.toBeUndefined();
    expect(sent()).toEqual({
      url: 'https://login.example.com/oauth2/revoke',
      method: 'POST',
      headers,
      body: { token: 'refresh-1', revoke_associated_sessions: 'LINKED' },
    });
  });

  it('says which of the two expired when Cognito refuses it', async () => {
    fetch.mockImplementation(async () => answer(400, { error: 'invalid_grant' }));
    await expect(cognito().swapCode('c', 'v', CALLBACK)).rejects.toMatchObject({
      code: 'code_expired',
    });
    await expect(cognito().customer('r')).rejects.toMatchObject({ code: 'session_expired' });
  });

  it.each<[string, () => Promise<Response>]>([
    ['a wrong client secret', async () => answer(400, { error: 'invalid_client' })],
    ['a Cognito failure', async () => answer(500, {})],
    ['a timeout', async () => Promise.reject(new DOMException('slow', 'TimeoutError'))],
    ['an answer that is not JSON', async () => new Response('<html>')],
    ['an answer without an ID token', async () => answer(200, {})],
    ['an ID token we cannot read', async () => answer(200, { id_token: 'nonsense' })],
    [
      'an ID token for another app',
      async () => answer(200, { id_token: idToken({ ...CLAIMS, aud: 'other' }) }),
    ],
    [
      'another kind of token',
      async () => answer(200, { id_token: idToken({ ...CLAIMS, token_use: 'access' }) }),
    ],
  ])('never blames the customer for %s', async (_, respond) => {
    fetch.mockImplementation(respond);
    await expect(cognito().customer('r')).rejects.toMatchObject({ code: 'login_failed' });
    await expect(cognito().swapCode('c', 'v', CALLBACK)).rejects.toMatchObject({
      code: 'login_failed',
    });
  });

  it('needs a refresh token to start a session', async () => {
    fetch.mockResolvedValue(answer(200, { id_token: idToken(CLAIMS) }));
    await expect(cognito().swapCode('c', 'v', CALLBACK)).rejects.toMatchObject({
      code: 'login_failed',
    });
  });

  it('reports a session it could not cancel', async () => {
    fetch.mockResolvedValue(answer(401, { error: 'invalid_client' }));
    await expect(cognito().revoke('r')).rejects.toMatchObject({ code: 'login_failed' });
  });

  it.each(Object.keys(SETTINGS))('is unavailable without %s', async (name) => {
    const partial = cognito({ ...SETTINGS, [name]: ' ' });
    const unavailable = { code: 'login_unavailable' };
    expect(() => partial.loginUrl(CALLBACK, 's', 'c')).toThrow(
      expect.objectContaining(unavailable),
    );
    await expect(partial.swapCode('c', 'v', CALLBACK)).rejects.toMatchObject(unavailable);
    await expect(partial.customer('r')).rejects.toMatchObject(unavailable);
    await expect(partial.revoke('r')).rejects.toMatchObject(unavailable);
    expect(fetch).not.toHaveBeenCalled();
  });
});
