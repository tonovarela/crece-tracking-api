import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';
import { adjuntoLogo, layoutCorreo } from '../../mail/layout.js';

export interface CorreoReporteCampania {
  tipo: 'avance' | 'cierre';
  campania: string;
  pdf: Buffer;
  xlsx: Buffer;
}

/** Reporte de envíos de una campaña (antes emails/campanias/notificacionReporteCampanias). */
@Injectable()
export class ReporteCampaniaMail implements Mailable<CorreoReporteCampania> {
  render({ tipo, campania, pdf, xlsx }: CorreoReporteCampania) {
    // Asuntos distintos para avance y cierre (R15).
    const subject =
      tipo === 'cierre'
        ? `Cierre de envíos de la campaña ${campania}: 100% entregada`
        : `Reporte de avance de envíos de la campaña ${campania}`;
    const titulo = tipo === 'cierre' ? 'Cierre de campaña · 100% entregada' : 'Avance de envíos';
    const mensaje =
      tipo === 'cierre'
        ? html`La campaña está al 100% de entrega. Se adjunta el detalle del envío.`
        : html`Se adjunta el detalle de tracking de la campaña.`;

    return {
      subject,
      html: layoutCorreo(
        html`
          <p style="margin:0 0 4px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b7280">${titulo}</p>
          <h1 style="margin:0 0 20px;font-size:20px;line-height:1.3;font-weight:600;color:#111827">${campania}</h1>
          <p style="margin:0 0 20px">${mensaje}</p>
          <p style="margin:0;color:#6b7280;font-size:13px">Adjuntos: reporte en PDF y detalle en Excel.</p>`,
        html`Equipo de Logística`,
      ),
      attachments: [
        adjuntoLogo,
        { filename: `Tracking[${campania}].pdf`, content: pdf, contentType: 'application/pdf' },
        {
          filename: `Tracking[${campania}].xlsx`,
          content: xlsx,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      ],
    };
  }
}
