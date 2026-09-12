import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, BadRequestException, ValidationError } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

function toFieldDetails(errors: ValidationError[], parent = ''): Array<{ field: string; message: string }> {
  const details: Array<{ field: string; message: string }> = [];
  for (const err of errors) {
    const field = parent ? `${parent}.${err.property}` : err.property;
    if (err.constraints) {
      for (const message of Object.values(err.constraints)) {
        details.push({ field, message });
      }
    }
    if (err.children?.length) {
      details.push(...toFieldDetails(err.children, field));
    }
  }
  return details;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Helmet HTTP security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
        },
      },
    }),
  );

  // Serve uploaded assets statically via native NestExpressApplication API with security headers
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.useStaticAssets(uploadsDir, {
    prefix: '/uploads/',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      );
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });

  // Serve SDK static assets
  const sdkDir = path.resolve(process.cwd(), 'public', 'sdk');
  if (fs.existsSync(sdkDir)) {
    app.useStaticAssets(sdkDir, { prefix: '/sdk/' });
  }

  // Cookie parser middleware for HTTP-only cookies
  app.use(cookieParser());

  // Global validation pipe for strict DTO handling
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors: ValidationError[]) => {
        const details = toFieldDetails(errors);
        const message = details.length
          ? details.map((d) => `${d.field}: ${d.message}`).join(', ')
          : 'Invalid request data. Please check your input and try again.';
        return new BadRequestException({
          code: 'VALIDATION_ERROR',
          message,
          details,
        });
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // CORS
  app.enableCors({
    origin: process.env.WEB_URL ?? 'http://localhost:9008',
    credentials: true,
  });

  // Swagger OpenAPI 3.0 Documentation
  const config = new DocumentBuilder()
    .setTitle('Landmaka Delivery Location & Routing Infrastructure API')
    .setDescription(
      'Phase 1 MVP B2B API for Nigerian logistics: structured landmark location capture and single-rider route optimization.',
    )
    .setVersion('1.0')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-api-key',
        in: 'header',
        description: 'Partner merchant API key (e.g., lm_test_key_pilot_01)',
      },
      'x-api-key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 9009;
  await app.listen(port);
  console.log(`Landmaka API running on http://localhost:${port}`);
  console.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
}

await bootstrap();
