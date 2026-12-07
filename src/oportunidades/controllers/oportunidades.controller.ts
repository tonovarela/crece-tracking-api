import { Controller, Get, Param } from '@nestjs/common';
import { OportunidadesService } from '../services/oportunidades.service.js';

/** Mismas rutas que CRECE: /api/v2/reporte/oportunidad/... */
@Controller('reporte/oportunidad')
export class OportunidadesController {
  constructor(private readonly oportunidades: OportunidadesService) {}

  /** Endpoint 1: tracking de todas las oportunidades en "Envio transito". */
  @Get('enviarmail/enTransito')
  enviarEnTransito() {
    return this.oportunidades.enviarEnTransito();
  }

  /** Endpoint 2: correo de entrega completa de una oportunidad (una sola vez). */
  @Get('enviarCorreoEstatusTerminado/:id_oportunidad')
  enviarTerminado(@Param('id_oportunidad') id: string) {
    return this.oportunidades.enviarTerminado(id.trim());
  }
}
