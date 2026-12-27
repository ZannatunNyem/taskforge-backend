import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { NestExpressApplication } from '@nestjs/platform-express';
import { dirname, join } from 'path';
import type { Request, Response } from 'express';
import 'dotenv/config';

import { AppModule } from './app.module';

// Resolve the installed Swagger UI package directory.
const swaggerUiPath = dirname(require.resolve('swagger-ui-dist'));

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Prevent access to uploaded task files through this route.
  app.use('/uploads/tasks', (_req: Request, res: Response) => {
    res.sendStatus(404);
  });

  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  app.use(cookieParser());

  // Allow the deployed frontend and local development frontend.
  app.enableCors({
    origin: [
      'http://localhost:5000',
      'https://taskforge-frontend-five.vercel.app',
    ],
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const config = new DocumentBuilder()
    .setTitle('Taskforge API')
    .setDescription('Taskforge Task Management API')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Taskforge API',
    useGlobalPrefix: false,
    customSwaggerUiPath: swaggerUiPath,
  });

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
