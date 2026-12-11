import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ redact: ['password', 'authorization'] }),
  });
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const origins = config.get('CORS_ORIGINS', { infer: true }).split(',').map((o) => o.trim()).filter(Boolean);
  if (origins.length) app.enableCors({ origin: origins });
  app.enableShutdownHooks();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Registro de ayudas API')
      .setDescription(
        'Backend para registrar ayudas con sincronización offline-first.\n\n' +
          'Toda petición exige la cabecera `x-api-key`. Las rutas `/admin/*` exigen además `Authorization: Bearer <token>` (obtenido en `POST /auth/login`).',
      )
      .setVersion('1.0')
      .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'api-key')
      .addBearerAuth()
      .addSecurityRequirements('api-key')
      .build(),
  );
  SwaggerModule.setup('openapi', app, document, { jsonDocumentUrl: 'openapi.json', ui: false });
  app.use('/docs', apiReference({ content: document, theme: 'default', pageTitle: 'Registro de ayudas API' }));

  const server = app.getHttpServer() as { keepAliveTimeout: number; headersTimeout: number };
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}
await bootstrap();
