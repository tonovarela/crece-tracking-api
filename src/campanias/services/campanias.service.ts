import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer } from '@nestjs/mail';
import { aplicarRedireccion, armarDestinatarios, type DestinatariosCorreo } from '../../common/correos.js';
import { conflicto, ErrorNegocio, mensajeDeError, noEncontrado, noProcesable } from '../../common/errores.js';
import { orientacionPdf, type Orientacion } from '../../common/pdf.js';
import { DESTINATARIOS, type Destinatarios } from '../../config/destinatarios.js';
import type { Env } from '../../config/env.js';
import { redireccionCorreo } from '../../mail/mail.config.js';
import type { CampaniaRow, ReporteCampania } from '../campania.types.js';
import { CampaniasRepository } from '../repositories/campanias.repository.js';
import { ReporteCampaniaMail } from '../mails/reporte-campania.mail.js';
import { pdfTrackingCampania } from '../tracking-campania.pdf.js';
import { excelTrackingCampania } from '../tracking-campania.xlsx.js';

export interface ResultadoAvances {
  total: number;
  enviadas: Array<{ id_campania: number; nombre: string; ordenes: number; destinatarios: number }>;
  /** Campañas sin órdenes: no se envía nada y se reporta aquí (R12). */
  omitidas: Array<{ id_campania: number; nombre: string; motivo: string }>;
  fallidas: Array<{ id_campania: number; nombre: string; motivo: string }>;
}

export interface ResultadoCierre {
  mensaje: string;
  id_campania: number;
  ordenes: number;
  forzado: boolean;
  destinatarios: DestinatariosCorreo;
}

@Injectable()
export class CampaniasService {
  private readonly logger = new Logger(CampaniasService.name);

  constructor(
    private readonly repo: CampaniasRepository,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
    @Inject(DESTINATARIOS) private readonly destinatarios: Destinatarios,
  ) {}

  /** Orientación de los PDF según PDF_ORIENTACION (SPEC 06). */
  private orientacion(): Orientacion {
    return orientacionPdf(this.config.get('PDF_ORIENTACION', { infer: true }));
  }

  /** Endpoint 4: PDF de tracking de una campaña. */
  async pdf(id: number): Promise<{ nombre: string; pdf: Buffer }> {
    const reporte = await this.armarReporte(id);
    if (!reporte) throw noEncontrado('Campania no encontrada');
    return { nombre: reporte.nombre, pdf: await pdfTrackingCampania(reporte, new Date(), this.orientacion()) };
  }

  /** Endpoint 3: reporte de avance de cada campaña pendiente; un error no corta el lote (R13). */
  async enviarAvances(): Promise<ResultadoAvances> {
    const campanias = await this.repo.listarPendientes();
    const resultado: ResultadoAvances = { total: campanias.length, enviadas: [], omitidas: [], fallidas: [] };

    for (const campania of campanias) {
      try {
        const reporte = await this.armarReporte(campania.id_campania);
        if (!reporte) {
          resultado.omitidas.push({ id_campania: campania.id_campania, nombre: campania.nombre, motivo: 'La campaña no tiene órdenes' });
          continue;
        }
        const destinatarios = await this.enviar(campania, reporte, 'avance');
        resultado.enviadas.push({
          id_campania: campania.id_campania,
          nombre: campania.nombre,
          ordenes: reporte.detalle.length,
          destinatarios: destinatarios.to.length + destinatarios.cc.length,
        });
      } catch (error) {
        this.logger.error(`No se pudo enviar el avance de la campaña ${campania.id_campania}`, error);
        resultado.fallidas.push({ id_campania: campania.id_campania, nombre: campania.nombre, motivo: mensajeDeError(error) });
      }
    }
    this.logger.log('Lote de avances de campañas terminado', {
      total: resultado.total,
      enviadas: resultado.enviadas.length,
      omitidas: resultado.omitidas.length,
      fallidas: resultado.fallidas.length,
    });
    return resultado;
  }

  /**
   * Endpoint 5: correo de cierre. Ya no responde "enviado" si no se envió nada (R12) y exige que
   * todas las órdenes estén entregadas, salvo `forzar` (R14).
   */
  async enviarCierre(id: number, forzar: boolean): Promise<ResultadoCierre> {
    const campania = await this.repo.obtener(id);
    if (!campania) throw noEncontrado('No existe información de esta campaña');

    const reporte = await this.armarReporte(id);
    if (!reporte) throw noProcesable('La campaña no tiene órdenes; no se envió el correo');

    const entregado = new Set(this.config.get('CAMPANIAS_ESTADOS_ENTREGADO', { infer: true }));
    const pendientes = reporte.detalle.filter((o) => !entregado.has(Number(o.id_estado)));
    if (pendientes.length > 0 && !forzar) {
      const porEstado: Record<string, number> = {};
      for (const o of pendientes) porEstado[o.descripcionEstado] = (porEstado[o.descripcionEstado] ?? 0) + 1;
      throw conflicto('La campaña no está al 100% de entrega; usa ?forzar=true para enviarlo de todos modos', {
        ordenes: reporte.detalle.length,
        pendientes: pendientes.length,
        pendientesPorEstado: porEstado,
      });
    }

    const destinatarios = await this.enviar(campania, reporte, 'cierre');
    return {
      mensaje: 'Correo de cierre enviado',
      id_campania: id,
      ordenes: reporte.detalle.length,
      forzado: pendientes.length > 0,
      destinatarios,
    };
  }

  private async armarReporte(id: number): Promise<ReporteCampania | null> {
    const detalle = await this.repo.tracking(id);
    if (detalle.length === 0) return null;
    return { id_campania: id, nombre: detalle[0].nombreCampania, detalle, resumen: await this.repo.resumen(id) };
  }

  private async enviar(campania: CampaniaRow, reporte: ReporteCampania, tipo: 'avance' | 'cierre'): Promise<DestinatariosCorreo> {
    const reglas = this.destinatarios.campanias;
    const destinatarios = armarDestinatarios(reglas.to, [
      ...reglas.cc,
      ...(reglas.ccPorTienda[String(campania.id_tienda ?? '')] ?? []),
    ]);

    const [pdf, xlsx] = await Promise.all([
      pdfTrackingCampania(reporte, new Date(), this.orientacion()),
      excelTrackingCampania(reporte),
    ]);
    try {
      await this.mailer.send(ReporteCampaniaMail, {
        ...aplicarRedireccion(destinatarios, redireccionCorreo(this.config)),
        data: { tipo, campania: reporte.nombre, pdf, xlsx },
      });
    } catch (error) {
      throw new ErrorNegocio(HttpStatus.BAD_GATEWAY, `No se pudo enviar el correo: ${mensajeDeError(error)}`);
    }
    return destinatarios;
  }
}
