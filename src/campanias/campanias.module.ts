import { Module } from '@nestjs/common';
import { DestinatariosModule } from '../config/destinatarios.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { CampaniasController } from './controllers/campanias.controller.js';
import { CampaniasRepository } from './repositories/campanias.repository.js';
import { CampaniasService } from './services/campanias.service.js';
import { ReporteCampaniaMail } from './mails/reporte-campania.mail.js';

@Module({
  imports: [DatabaseModule, DestinatariosModule],
  controllers: [CampaniasController],
  providers: [CampaniasService, CampaniasRepository, ReporteCampaniaMail],
})
export class CampaniasModule {}
