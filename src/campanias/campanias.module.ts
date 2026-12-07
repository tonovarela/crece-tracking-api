import { Module } from '@nestjs/common';
import { DestinatariosModule } from '../config/destinatarios.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { CampaniasController } from './campanias.controller.js';
import { CampaniasRepository } from './campanias.repository.js';
import { CampaniasService } from './campanias.service.js';
import { ReporteCampaniaMail } from './mails/reporte-campania.mail.js';

@Module({
  imports: [DatabaseModule, DestinatariosModule],
  controllers: [CampaniasController],
  providers: [CampaniasService, CampaniasRepository, ReporteCampaniaMail],
})
export class CampaniasModule {}
