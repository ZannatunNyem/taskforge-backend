import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import type { Request, Response } from 'express';
import 'dotenv/config';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.use('/uploads/tasks', (_req: Request, res: Response) => {
    res.sendStatus(404);
  });

  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  app.use(cookieParser());

  app.enableCors({
    origin: [
      'http://localhost:5000',
      'https://YOUR-FRONTEND-DOMAIN.vercel.app',
    ],
    credentials: true,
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
    customSwaggerUiPath: join(process.cwd(), 'node_modules', 'swagger-ui-dist'),
  });

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
