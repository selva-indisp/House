import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { traceCall } from '../logging/trace.js';
import type { Customer } from './auth.types.js';
import { AuthError, type AuthErrorCode } from './auth-error.js';

type Answer = { ok: boolean; body: Record<string, unknown> };

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

function parse(json: string): Record<string, unknown> {
  try {
    return Object(JSON.parse(json));
  } catch {
    return {};
  }
}

/** The only class that talks to AWS Cognito, through the web addresses of its user pool. */
@Injectable()
export class Cognito {
  constructor(private readonly config: ConfigService) {}

  /** Where the browser goes to log in with Google. */
  loginUrl(callbackUrl: string, state: string, challenge: string): string {
    const { domain, clientId } = this.settings();
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: callbackUrl,
      identity_provider: 'Google',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    return `${domain}/oauth2/authorize?${query}`;
  }

  async swapCode(
    code: string,
    verifier: string,
    callbackUrl: string,
  ): Promise<{ refreshToken: string; customer: Customer }> {
    const tokens = await this.tokens('code_expired', {
      grant_type: 'authorization_code',
      code,
      redirect_uri: callbackUrl,
      code_verifier: verifier,
    });
    const refreshToken = text(tokens.refresh_token);
    if (!refreshToken) throw new AuthError('login_failed');
    return { refreshToken, customer: this.readCustomer(tokens.id_token) };
  }

  async customer(refreshToken: string): Promise<Customer> {
    const tokens = await this.tokens('session_expired', {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    return this.readCustomer(tokens.id_token);
  }

  async revoke(refreshToken: string): Promise<void> {
    const { ok } = await this.post('revoke', {
      token: refreshToken,
      // Also ends Cognito's own browser session, so the next login can use another account.
      revoke_associated_sessions: 'LINKED',
    });
    if (!ok) throw new AuthError('login_failed');
  }

  private async tokens(refused: AuthErrorCode, fields: Record<string, string>) {
    const { ok, body } = await this.post('token', {
      client_id: this.settings().clientId,
      ...fields,
    });
    if (ok) return body;
    // Every other error is our set-up or Cognito itself, so it must not log customers out.
    throw new AuthError(body.error === 'invalid_grant' ? refused : 'login_failed');
  }

  private async post(path: 'token' | 'revoke', fields: Record<string, string>): Promise<Answer> {
    const { domain, clientId, clientSecret } = this.settings();
    const key = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const send = async (): Promise<Answer> => {
      const res = await fetch(`${domain}/oauth2/${path}`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${key}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(fields).toString(),
        signal: AbortSignal.timeout(10_000),
      });
      return { ok: res.ok, body: parse(await res.text()) };
    };
    try {
      return await traceCall(`Cognito ${path}`, send, {
        describe: ({ ok, body }) => (ok ? {} : { error: text(body.error) ?? 'unknown' }),
      });
    } catch {
      throw new AuthError('login_failed');
    }
  }

  /**
   * Reads the customer from an ID token. The signature isn't checked, because the token comes
   * straight from Cognito. Never use this for a token that someone sent us.
   */
  private readCustomer(idToken: unknown): Customer {
    const payload = text(idToken)?.split('.')[1] ?? '';
    const claims = parse(Buffer.from(payload, 'base64url').toString());
    const id = text(claims.sub);
    if (!id || claims.aud !== this.settings().clientId || claims.token_use !== 'id') {
      throw new AuthError('login_failed');
    }
    return {
      id,
      name: text(claims.name),
      email: text(claims.email),
      phone: text(claims.phone_number),
    };
  }

  private settings() {
    const read = (name: string) => {
      const value = this.config.get<string>(name)?.trim();
      if (!value) throw new AuthError('login_unavailable');
      return value;
    };
    return {
      domain: read('COGNITO_DOMAIN').replace(/\/$/, ''),
      clientId: read('COGNITO_CLIENT_ID'),
      clientSecret: read('COGNITO_CLIENT_SECRET'),
    };
  }
}
