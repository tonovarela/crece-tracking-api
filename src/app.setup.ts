import type { INestApplication } from '@nestjs/common';

/** Configuración compartida por main.ts y las pruebas e2e. */
export function configurarApp(app: INestApplication): INestApplication {
  // Mismo prefijo que las rutas de CRECE: /api/v2/... El visor (/) y health quedan fuera.
  app.setGlobalPrefix('api/v2', { exclude: ['health', '/'] });
  app.enableShutdownHooks();
  return app;
}
