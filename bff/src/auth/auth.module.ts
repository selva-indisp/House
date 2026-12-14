import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { Cognito } from './cognito.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, Cognito],
})
export class AuthModule {}
