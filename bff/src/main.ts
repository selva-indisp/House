import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupDocs } from './docs/docs.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000' });
  setupDocs(app);
  await app.listen(process.env.PORT ?? 4000);
}
// Not awaited: Vercel only opens the port once this file has loaded, so awaiting it here hangs.
void bootstrap();
