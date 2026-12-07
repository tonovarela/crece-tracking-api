import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MailModule } from '@nestjs/mail';
import { CampaniasModule } from './campanias/campanias.module.js';
import { ApiKeyGuard } from './common/api-key.guard.js';
import { validarEnv, type Env } from './config/env.js';
import { HealthController } from './health/health.controller.js';
import { opcionesCorreo } from './mail/mail.config.js';
import { OportunidadesModule } from './oportunidades/oportunidades.module.js';
import { VisorController } from './visor/visor.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEnv }),
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => opcionesCorreo(config),
    }),
    OportunidadesModule,
    CampaniasModule,
  ],
  controllers: [HealthController, VisorController],
  providers: [{ provide: APP_GUARD, useClass: ApiKeyGuard }],
})
export class AppModule {}
