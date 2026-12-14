import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Customer, LoginStart, Session } from './auth.types.js';
import { Cognito } from './cognito.js';

/** Must match RefreshTokenValidity in infra/google-login.yaml. */
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

const random = () => randomBytes(32).toString('base64url');

@Injectable()
export class AuthService {
  constructor(private readonly cognito: Cognito) {}

  start(callbackUrl: string): LoginStart {
    const state = random();
    const verifier = random();
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    return { url: this.cognito.loginUrl(callbackUrl, state, challenge), state, verifier };
  }

  async finish(code: string, verifier: string, callbackUrl: string): Promise<Session> {
    const { refreshToken, customer } = await this.cognito.swapCode(code, verifier, callbackUrl);
    const expiresAt = new Date(Date.now() + SESSION_MS).toISOString();
    return { session: refreshToken, expiresAt, user: customer };
  }

  me(session: string): Promise<Customer> {
    return this.cognito.customer(session);
  }

  logOut(session: string): Promise<void> {
    return this.cognito.revoke(session);
  }
}
