import { Controller, Get, HttpStatus, Param, ParseIntPipe, Query, StreamableFile } from '@nestjs/common';
import { CampaniasService } from '../services/campanias.service.js';

const idCampania = new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

/** Mismas rutas que CRECE: /api/v2/orden/... */
@Controller('orden')
export class CampaniasController {
  constructor(private readonly campanias: CampaniasService) {}

  /** Endpoint 3: reporte de avance de todas las campañas pendientes. */
  @Get('reporte/trackingCampanias')
  enviarAvances() {
    return this.campanias.enviarAvances();
  }

  /** Endpoint 4: PDF de tracking de una campaña, para verlo en el navegador. */
  @Get('reporteCampania/:id_campania')
  async pdf(@Param('id_campania', idCampania) id: number) {
    const { nombre, pdf } = await this.campanias.pdf(id);
    const archivo = `Tracking[${nombre}].pdf`;
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="${archivo.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(archivo)}`,
    });
  }

  /** Endpoint 5: correo de cierre de una campaña. `?forzar=true` lo envía aunque haya órdenes pendientes. */
  @Get('enviarReporteCampania/:id_campania/terminado')
  enviarCierre(@Param('id_campania', idCampania) id: number, @Query('forzar') forzar?: string) {
    return this.campanias.enviarCierre(id, forzar === 'true' || forzar === '1');
  }
}
