import { applyDecorators } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiProperty, ApiUnauthorizedResponse } from '@nestjs/swagger';

export class ApiError {
  @ApiProperty({ example: 401 })
  statusCode: number;

  @ApiProperty({ example: 'Missing or invalid x-api-key' })
  message: string;

  @ApiProperty({ example: 'Unauthorized' })
  error: string;
}

const example = (statusCode: number, error: string, message: string) => ({
  type: ApiError,
  example: { statusCode, message, error },
});

/** Documents the errors that every endpoint reading from Contentful can return. */
export const ApiCommonErrors = () =>
  applyDecorators(
    ApiUnauthorizedResponse({
      description: 'The x-api-key header is missing or wrong.',
      ...example(401, 'Unauthorized', 'Missing or invalid x-api-key'),
    }),
    ApiBadGatewayResponse({
      description: 'Contentful could not be read.',
      ...example(502, 'Bad Gateway', 'Could not read jewels from Contentful'),
    }),
  );
