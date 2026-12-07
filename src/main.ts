import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurarApp } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      json: process.env.NODE_ENV === 'production',
      redact: ['password', 'x-api-key', 'api_key', 'authorization'],
    }),
  });
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
