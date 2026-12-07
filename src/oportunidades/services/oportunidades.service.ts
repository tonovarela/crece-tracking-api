import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer } from '@nestjs/mail';
import { aplicarRedireccion, armarDestinatarios } from '../../common/correos.js';
import { conflicto, ErrorNegocio, mensajeDeError, noEncontrado, noProcesable } from '../../common/errores.js';
import { orientacionPdf } from '../../common/pdf.js';
import { DESTINATARIOS, type Destinatarios } from '../../config/destinatarios.js';
import type { Env } from '../../config/env.js';
import { redireccionCorreo } from '../../mail/mail.config.js';
import { TrackingOportunidadMail, type TipoCorreoOportunidad } from '../mails/tracking-oportunidad.mail.js';
import type { OportunidadRow, ReporteOportunidad, Vendedor } from '../oportunidad.types.js';
import { OportunidadesRepository } from '../repositories/oportunidades.repository.js';
import { pdfTrackingOportunidad } from '../tracking-oportunidad.pdf.js';
import { excelTrackingOportunidad } from '../tracking-oportunidad.xlsx.js';

export const ESTADO_EN_TRANSITO = 'Envio transito';
export const ESTADO_TERMINADO = 'Envio terminado';

export interface DestinatariosEnviados {
  to: string[];
  cc: string[];
  /** Correos inválidos que venían de la base de datos y no se usaron. */
  descartados: string[];
}

export interface ResultadoEnTransito {
  total: number;
  enviados: Array<{ id_oportunidad: string; nombre: string; orden_metrics: string | null; destinatarios: number }>;
  fallidos: Array<{ id_oportunidad: string; nombre: string; motivo: string }>;
}

export interface ResultadoTerminado {
  mensaje: string;
  id_oportunidad: string;
  destinatarios: DestinatariosEnviados;
}

@Injectable()
export class OportunidadesService {
  private readonly logger = new Logger(OportunidadesService.name);

  constructor(
    private readonly repo: OportunidadesRepository,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
    @Inject(DESTINATARIOS) private readonly destinatarios: Destinatarios,
  ) {}

  /**
   * Endpoint 1. Envía el tracking de cada oportunidad en "Envio transito". Un error en una
   * oportunidad ya no corta el lote (R3): se reporta en `fallidos` y se sigue con la siguiente.
   */
  async enviarEnTransito(): Promise<ResultadoEnTransito> {
    const lista = await this.repo.listarPorEstado(ESTADO_EN_TRANSITO);
    const resultado: ResultadoEnTransito = { total: lista.length, enviados: [], fallidos: [] };

    for (const item of lista) {
      try {
        const oportunidad = await this.repo.obtenerPorId(item.id_Oportunidad);
        if (!oportunidad) throw noEncontrado('Oportunidad no existe');
        const reporte = await this.armarReporte(oportunidad);
        const destinatarios = await this.enviarReporte(reporte, 'transito');
        resultado.enviados.push({
          id_oportunidad: item.id_Oportunidad,
          nombre: item.nombre,
          orden_metrics: item.orden_metrics,
          destinatarios: destinatarios.to.length + destinatarios.cc.length,
        });
      } catch (error) {
        this.logger.error(`No se pudo enviar el tracking en tránsito de ${item.id_Oportunidad}`, error);
        resultado.fallidos.push({ id_oportunidad: item.id_Oportunidad, nombre: item.nombre, motivo: mensajeDeError(error) });
      }
    }
    this.logger.log('Lote en tránsito terminado', {
      total: resultado.total,
      enviados: resultado.enviados.length,
      fallidos: resultado.fallidos.length,
    });
    return resultado;
  }

  /**
   * Endpoint 2. Envía una sola vez el correo de entrega completa. Respuestas con código HTTP
   * real (R6) y validación de estado (R7, configurable).
   */
  async enviarTerminado(id: string): Promise<ResultadoTerminado> {
    const oportunidad = await this.repo.obtenerPorId(id);
    if (!oportunidad) throw noEncontrado('Oportunidad no existe');
    if (yaEnviado(oportunidad.correo_enviado_vendedor)) throw conflicto('Correo enviado anteriormente');
    if (
      this.config.get('OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO', { infer: true }) &&
      oportunidad.id_estado !== ESTADO_TERMINADO
    ) {
      throw conflicto(`La oportunidad no está en "${ESTADO_TERMINADO}"`, { estado: oportunidad.id_estado });
    }

    // Se arma todo antes de reservar: si falta el vendedor o falla una consulta, la bandera no se toca.
    const reporte = await this.armarReporte(oportunidad);

    if (!(await this.repo.reservarEnvioTerminado(id))) {
      throw conflicto('Correo enviado anteriormente');
    }
    let destinatarios: DestinatariosEnviados;
    try {
      destinatarios = await this.enviarReporte(
        reporte,
        Number(oportunidad.esMuestra) === 1 ? 'terminado-muestra' : 'terminado',
      );
    } catch (error) {
      await this.repo
        .liberarEnvioTerminado(id)
        .catch((e) => this.logger.error(`No se pudo liberar la bandera de ${id}; revisar a mano`, e));
      throw error;
    }
    // El correo ya salió: si esto falla solo se pierde la fecha, no se debe reenviar.
    await this.repo
      .confirmarEnvioTerminado(id)
      .catch((e) => this.logger.error(`Correo enviado pero no se guardó fechaEnvioTerminado de ${id}`, e));

    return { mensaje: 'mensaje enviado', id_oportunidad: id, destinatarios };
  }

  private async armarReporte(oportunidad: OportunidadRow): Promise<ReporteOportunidad> {
    const id = oportunidad.id_Oportunidad;
    const vendedor = await this.obtenerVendedor(oportunidad);

    const [auxiliares, correosManual, resumenCrece, porcentajeCrece, resumenExterno, porcentajeExterno, guiasCrece, guiasExternas] =
      await Promise.all([
        this.repo.obtenerAuxiliaresVendedor(vendedor.email),
        this.repo.obtenerCorreosOportunidadManual(id),
        this.repo.resumenCrece(id),
        this.repo.porcentajeCrece(id),
        this.repo.resumenExterno(id),
        this.repo.porcentajeExterno(id),
        this.repo.guiasCrece(id),
        this.repo.guiasExternas(id),
      ]);

    const porCliente = this.destinatarios.oportunidades.porClienteCRM[String(oportunidad.clienteCRM ?? '')] ?? [];

    return {
      oportunidad,
      vendedor,
      personalExterno: [...auxiliares, ...porCliente, ...correosManual],
      resumenCrece,
      porcentajeCrece,
      resumenExterno,
      porcentajeExterno,
      guiasCrece,
      guiasExternas,
    };
  }

  /** Vendedor por prefijo del id (p. ej. "E" → Literatura) o desde v_catAgentesCLogin (R4). */
  private async obtenerVendedor(oportunidad: OportunidadRow): Promise<Vendedor> {
    const porPrefijo = this.destinatarios.oportunidades.vendedorPorPrefijo.find((v) =>
      oportunidad.id_Oportunidad.startsWith(v.prefijo),
    );
    if (porPrefijo) return { nombre: porPrefijo.nombre, email: porPrefijo.email };

    const vendedor = await this.repo.obtenerVendedor(oportunidad.id_Oportunidad);
    if (!vendedor?.email) {
      throw noProcesable(`El vendedor "${oportunidad.vendedor ?? ''}" no tiene correo en v_catAgentesCLogin`);
    }
    return vendedor;
  }

  private async enviarReporte(reporte: ReporteOportunidad, tipo: TipoCorreoOportunidad): Promise<DestinatariosEnviados> {
    const destinatarios = armarDestinatarios(
      [reporte.vendedor.email, ...reporte.personalExterno],
      this.destinatarios.oportunidades.cc,
    );
    if (destinatarios.to.length === 0) {
      throw noProcesable('La oportunidad no tiene destinatarios válidos', { descartados: destinatarios.descartados });
    }
    if (destinatarios.descartados.length > 0) {
      this.logger.warn(`Correos inválidos descartados en ${reporte.oportunidad.id_Oportunidad}`, {
        descartados: destinatarios.descartados,
      });
    }

    const [pdf, xlsx] = await Promise.all([
      // Orientación según PDF_ORIENTACION (SPEC 06).
      pdfTrackingOportunidad(reporte, new Date(), orientacionPdf(this.config.get('PDF_ORIENTACION', { infer: true }))),
      excelTrackingOportunidad(reporte),
    ]);
    try {
      await this.mailer.send(TrackingOportunidadMail, {
        ...aplicarRedireccion(destinatarios, redireccionCorreo(this.config)),
        data: { tipo, reporte, pdf, xlsx },
      });
    } catch (error) {
      throw new ErrorNegocio(HttpStatus.BAD_GATEWAY, `No se pudo enviar el correo: ${mensajeDeError(error)}`);
    }
    return destinatarios;
  }
}

function yaEnviado(valor: OportunidadRow['correo_enviado_vendedor']): boolean {
  return valor === true || String(valor) === '1';
}
