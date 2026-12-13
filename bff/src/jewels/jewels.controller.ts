import { applyDecorators, Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { ApiCommonErrors, ApiError } from '../docs/api-errors.js';
import {
  FILTER_KEYS,
  type FilterKey,
  FilterOptions,
  Jewel,
  type JewelQuery,
} from './jewel.types.js';
import { JewelsService } from './jewels.service.js';

const EXAMPLES: Record<FilterKey, string> = {
  category: 'necklaces',
  finish: 'antique-gold',
  stone: 'pearl,ruby',
  style: 'temple',
  occasion: 'bridal',
};

const ApiFilters = () =>
  applyDecorators(
    ...FILTER_KEYS.map((name) =>
      ApiQuery({
        name,
        required: false,
        type: String,
        description: `One or more ${name} slugs, separated by commas, such as \`${EXAMPLES[name]}\`.`,
      }),
    ),
  );

@ApiCommonErrors()
@Controller('jewels')
export class JewelsController {
  constructor(private readonly jewels: JewelsService) {}

  @ApiOperation({
    summary: 'List jewels',
    description:
      'Newest first. A jewel matches a filter if it has any of its values, and must match every filter used: `?stone=pearl,ruby&occasion=bridal` returns bridal jewels with pearl or ruby.',
  })
  @ApiFilters()
  @ApiOkResponse({ type: [Jewel] })
  @Get()
  findAll(@Query() query: JewelQuery): Promise<Jewel[]> {
    return this.jewels.findAll(query);
  }

  // Must stay above :slug, which would otherwise catch /jewels/filters.
  @ApiOperation({
    summary: 'List filter options',
    description: 'Every category and tag that jewels can be filtered by.',
  })
  @ApiOkResponse({ type: FilterOptions })
  @Get('filters')
  filters(): Promise<FilterOptions> {
    return this.jewels.filters();
  }

  @ApiOperation({ summary: 'Get one jewel' })
  @ApiParam({ name: 'slug', example: 'meenakshi-temple-haaram' })
  @ApiOkResponse({ type: Jewel })
  @ApiNotFoundResponse({
    description: 'There is no such jewel.',
    type: ApiError,
    example: { statusCode: 404, message: 'Jewel not found', error: 'Not Found' },
  })
  @Get(':slug')
  findOne(@Param('slug') slug: string): Promise<Jewel> {
    return this.jewels.findOne(slug);
  }
}
