import { applyDecorators, Body, Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { Customer, FinishBody, LoginStart, Session, StartBody } from './auth.types.js';
import { AuthError } from './auth-error.js';

/** Request bodies come from outside, so check them before use. */
function text(value: unknown, max = 2048): string {
  if (typeof value !== 'string' || !value || value.length > max) {
    throw new AuthError('invalid_request');
  }
  return value;
}

/** Cognito has the list of allowed addresses. This only refuses what can never be one. */
function callback(value: unknown): string {
  const address = text(value, 500);
  const url = URL.parse(address);
  const allowed =
    url?.protocol === 'https:' || (url?.protocol === 'http:' && url.hostname === 'localhost');
  if (!allowed) throw new AuthError('invalid_request');
  return address;
}

function bearer(header?: string): string {
  const session = header?.match(/^Bearer (\S{1,4096})$/)?.[1];
  if (!session) throw new AuthError('session_expired');
  return session;
}

const ApiSession = () =>
  applyDecorators(
    ApiSecurity({ 'x-api-key': [], session: [] }),
    ApiUnauthorizedResponse({
      description: '`session_expired`: log in again. Without a `code`, the x-api-key is wrong.',
    }),
  );

const ApiCognitoError = () =>
  ApiBadGatewayResponse({ description: '`login_failed`: AWS Cognito could not be used.' });

@ApiTags('Login')
@ApiUnauthorizedResponse({ description: 'The x-api-key header is missing or wrong.' })
@ApiServiceUnavailableResponse({ description: '`login_unavailable`: login is not set up.' })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @ApiOperation({
    summary: 'Start a Google login',
    description: 'Makes the address that takes the customer to Google, through AWS Cognito.',
  })
  @ApiOkResponse({ type: LoginStart })
  @ApiBadRequestResponse({ description: '`invalid_request`.' })
  @HttpCode(200)
  @Post('google/start')
  start(@Body() body?: Partial<StartBody>): LoginStart {
    return this.auth.start(callback(body?.callbackUrl));
  }

  @ApiOperation({
    summary: 'Finish a Google login',
    description: 'Swaps the code from the callback address for a session. A code works once.',
  })
  @ApiOkResponse({ type: Session })
  @ApiBadRequestResponse({ description: '`invalid_request` or `code_expired`.' })
  @ApiCognitoError()
  @HttpCode(200)
  @Post('google/finish')
  finish(@Body() body?: Partial<FinishBody>): Promise<Session> {
    return this.auth.finish(text(body?.code), text(body?.verifier), callback(body?.callbackUrl));
  }

  @ApiOperation({ summary: 'The logged-in customer' })
  @ApiSession()
  @ApiOkResponse({ type: Customer })
  @ApiCognitoError()
  @Get('me')
  me(@Headers('authorization') authorization?: string): Promise<Customer> {
    return this.auth.me(bearer(authorization));
  }

  @ApiOperation({ summary: 'Log out', description: 'Cancels this session. Others stay.' })
  @ApiSession()
  @ApiNoContentResponse()
  @ApiCognitoError()
  @HttpCode(204)
  @Post('logout')
  logOut(@Headers('authorization') authorization?: string): Promise<void> {
    return this.auth.logOut(bearer(authorization));
  }
}
