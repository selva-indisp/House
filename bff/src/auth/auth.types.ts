import { ApiProperty } from '@nestjs/swagger';

export class StartBody {
  @ApiProperty({
    example: 'https://anbudanbhuvi.com/auth/callback',
    description: 'Where the customer returns to. Must be one of the addresses set in Cognito.',
  })
  callbackUrl: string;
}

export class LoginStart {
  @ApiProperty({ description: 'Send the customer’s browser here.' })
  url: string;

  @ApiProperty({ description: 'Must match the `state` in the callback address.' })
  state: string;

  @ApiProperty({ description: 'Keep it out of the page, and send it to `finish`.' })
  verifier: string;
}

export class FinishBody {
  @ApiProperty({ description: 'From the callback address.' })
  code: string;

  @ApiProperty({ description: 'From `start`.' })
  verifier: string;

  @ApiProperty({
    example: 'https://anbudanbhuvi.com/auth/callback',
    description: 'The same one as for `start`.',
  })
  callbackUrl: string;
}

export class Customer {
  @ApiProperty({ example: 'a1b2c3d4-5678-90ab-cdef-example11111' })
  id: string;

  @ApiProperty({ type: String, nullable: true, example: 'Asha' })
  name: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'asha@example.com' })
  email: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  phone: string | null;
}

export class Session {
  @ApiProperty({ description: 'Send as `Authorization: Bearer <session>`. Treat it as a secret.' })
  session: string;

  @ApiProperty({ example: '2026-12-28T10:00:00.000Z' })
  expiresAt: string;

  @ApiProperty({ type: Customer })
  user: Customer;
}
