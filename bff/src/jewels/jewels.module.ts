import { Module } from '@nestjs/common';
import { ContentfulModule } from '../contentful/contentful.module.js';
import { JewelsController } from './jewels.controller.js';
import { JewelsService } from './jewels.service.js';

@Module({
  imports: [ContentfulModule],
  controllers: [JewelsController],
  providers: [JewelsService],
})
export class JewelsModule {}
