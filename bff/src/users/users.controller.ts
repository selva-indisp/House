import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ApiCommonErrors } from '../docs/api-errors.js';
import { User, UsersService } from './users.service.js';

@ApiCommonErrors()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @ApiOperation({ summary: 'List users', description: 'Sorted by name, up to 100.' })
  @ApiOkResponse({ type: [User] })
  @Get()
  findAll(): Promise<User[]> {
    return this.users.findAll();
  }
}
