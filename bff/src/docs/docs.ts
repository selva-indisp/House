import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';

// Pinned, because people type the API key into this page: a new release can't change it unnoticed.
const SCALAR_SCRIPT = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.88.0/esm.js';

/**
 * Serves the API documentation at /docs and its OpenAPI file at /openapi.json.
 * Guards don't run for these two, so anyone can open them without a key, in production too.
 * They describe the API; its endpoints still need the key.
 */
export function setupDocs(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('House of AB API')
    .setDescription(
      'Content and login for the House of AB website. Content comes from Contentful, customers from AWS Cognito. Every request needs the `x-api-key` header.',
    )
    .setVersion('1.0')
    // Relative, so the page always calls the server it was opened on.
    .addServer('/')
    .addApiKey({ type: 'apiKey', in: 'header', name: 'x-api-key' }, 'x-api-key')
    .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'session')
    .addSecurityRequirements('x-api-key')
    .build();

  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
    ui: false,
    raw: ['json'],
    jsonDocumentUrl: 'openapi.json',
  });

  app.use(
    '/docs',
    apiReference({
      url: '/openapi.json',
      pageTitle: 'House of AB API',
      bundle: SCALAR_SCRIPT,
      // Off: features that send the API description to Scalar's own services.
      agent: { disabled: true },
      mcp: { disabled: true },
      hideClientButton: true,
      showDeveloperTools: 'never',
      telemetry: false,
    }),
  );
}
