import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { html, type Mailable, type SafeHtml } from '@nestjs/mail';
import type { Env } from '../../config/env.js';
import { adjuntoLogo, botonCorreo, layoutCorreo } from '../../mail/layout.js';
import type { ReporteOportunidad } from '../oportunidad.types.js';

export type TipoCorreoOportunidad = 'transito' | 'terminado' | 'terminado-muestra';

export interface CorreoTrackingOportunidad {
  tipo: TipoCorreoOportunidad;
  reporte: ReporteOportunidad;
  pdf: Buffer;
  xlsx: Buffer;
}

/** Id de usuario de CRECE que se usaba en el link cuando el vendedor no tiene usuario (igual que en CRECE). */
const ID_USUARIO_POR_DEFECTO = 27;

/**
 * Correo al vendedor con el tracking de su oportunidad. Reemplaza las vistas
 * emails/vendedores/notificacionOportunidadTransito, notificacionOportunidadEnviado
 * y muestras/notificacionOportunidadEnviado.
 */
@Injectable()
export class TrackingOportunidadMail implements Mailable<CorreoTrackingOportunidad> {
  constructor(private readonly config: ConfigService<Env, true>) {}

  render({ tipo, reporte, pdf, xlsx }: CorreoTrackingOportunidad) {
    const { oportunidad } = reporte;
    const orden = oportunidad.orden_metrics ?? '';
    const sufijo = `[${orden}] [${oportunidad.nombre}]`;
    const subject =
      tipo === 'transito' ? `Estatus de envios de la orden ${sufijo}` : `Entrega completa de la orden ${sufijo}`;

    return {
      subject,
      html: layoutCorreo(this.contenido(tipo, reporte), html`Equipo de Logística`),
      attachments: [
        adjuntoLogo,
        { filename: `Tracking[${orden}].pdf`, content: pdf, contentType: 'application/pdf' },
        {
          filename: `Tracking[${orden}].xlsx`,
          content: xlsx,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      ],
    };
  }

  private contenido(tipo: TipoCorreoOportunidad, { oportunidad, vendedor }: ReporteOportunidad): SafeHtml {
    const orden = oportunidad.orden_metrics ? html` · Orden ${oportunidad.orden_metrics}` : '';
    const encabezado = (titulo: string) => html`
      <p style="margin:0 0 4px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b7280">${titulo}</p>
      <h1 style="margin:0 0 20px;font-size:20px;line-height:1.3;font-weight:600;color:#111827">${oportunidad.nombre}</h1>`;
    const adjuntos = html`<p style="margin:0;color:#6b7280;font-size:13px">Adjuntos: reporte en PDF y detalle en Excel${orden}.</p>`;

    if (tipo === 'transito') {
      return html`
        ${encabezado('Envíos en tránsito')}
        <p style="margin:0 0 16px">Hola ${vendedor.nombre},</p>
        <p style="margin:0 0 20px">Te compartimos el resumen de las guías de envío generadas para esta orden.</p>
        ${adjuntos}`;
    }
    if (tipo === 'terminado-muestra') {
      return html`
        ${encabezado('Entrega completa · Muestra')}
        <p style="margin:0 0 20px">Se adjunta el reporte de cierre de entrega de la OP <b>${oportunidad.nombre}</b>: 100% entregado.</p>
        <p style="margin:0 0 20px;padding:10px 14px;background:#f5f6f8;border-radius:6px;font-size:13px;color:#374151">Orden con bandera en muestra</p>
        ${adjuntos}`;
    }
    const base = this.config.get('CRECE_URL_BASE', { infer: true }).replace(/\/$/, '');
    const usuario = oportunidad.id_usuario ?? ID_USUARIO_POR_DEFECTO;
    const link = `${base}/vendedor/${usuario}?id=${encodeURIComponent(oportunidad.id_Oportunidad)}`;
    return html`
      ${encabezado('Entrega completa')}
      <p style="margin:0 0 16px">Hola ${vendedor.nombre},</p>
      <p style="margin:0">Los envíos de esta orden se entregaron al 100%. Agradecemos nos indiques el número de factura
        al que se cargará este envío y el monto cobrado al cliente.</p>
      ${botonCorreo(link, 'Registrar factura y monto')}
      <p style="margin:0 0 20px;font-size:13px;color:#b45309">Es importante recibir esta información dentro de los 10 días posteriores a este correo.</p>
      ${adjuntos}`;
  }
}
