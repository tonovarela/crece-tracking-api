import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { DestinatariosModule } from '../config/destinatarios.module.js';
import { TrackingOportunidadMail } from './mails/tracking-oportunidad.mail.js';
import { OportunidadesController } from './controllers/oportunidades.controller.js';
import { OportunidadesRepository } from './repositories/oportunidades.repository.js';
import { OportunidadesService } from './services/oportunidades.service.js';

@Module({
  imports: [DatabaseModule, DestinatariosModule],
  controllers: [OportunidadesController],
  providers: [OportunidadesService, OportunidadesRepository, TrackingOportunidadMail],
})
export class OportunidadesModule {}
