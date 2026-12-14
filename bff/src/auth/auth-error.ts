import { HttpException } from '@nestjs/common';

/** Every way login can fail. The website picks its message by `code`. */
const ERRORS = {
  invalid_request: [400, 'The request is missing something or has a wrong value'],
  code_expired: [400, 'The login code was already used or has expired'],
  session_expired: [401, 'The session is missing, expired or no longer valid'],
  login_failed: [502, 'Login could not be completed'],
  login_unavailable: [503, 'Login is not set up'],
} as const satisfies Record<string, readonly [number, string]>;

export type AuthErrorCode = keyof typeof ERRORS;

export class AuthError extends HttpException {
  constructor(readonly code: AuthErrorCode) {
    const [statusCode, message] = ERRORS[code];
    super({ statusCode, message, code }, statusCode);
  }
}
