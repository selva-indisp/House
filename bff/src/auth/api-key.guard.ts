import { createHash, timingSafeEqual } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

const sha256 = (value: string) => createHash('sha256').update(value).digest();

/** Registered for the whole app in AppModule, so new endpoints are protected by default. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly expected: Buffer;

  constructor(config: ConfigService) {
    this.expected = sha256(config.getOrThrow<string>('BFF_API_KEY'));
  }

  canActivate(context: ExecutionContext): boolean {
    const key = context.switchToHttp().getRequest<Request>().header('x-api-key');
    // Hashing gives both sides the same length, which timingSafeEqual requires.
    if (!key || !timingSafeEqual(sha256(key), this.expected)) {
      throw new UnauthorizedException('Missing or invalid x-api-key');
    }
    return true;
  }
}
