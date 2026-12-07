import { html, type MailAttachmentInput, type SafeHtml } from '@nestjs/mail';
import { LOGO_LITOPROCESS_DATA_URL } from '../common/logo.js';

const LOGO_CID = 'logo-litoprocess';

/**
 * El logo va incrustado en el correo (CID) y no como URL: Outlook y otros clientes bloquean
 * las imágenes remotas por defecto. Cada correo que usa `layoutCorreo` debe adjuntarlo.
 */
export const adjuntoLogo: MailAttachmentInput = {
  filename: 'litoprocess.png',
  content: Buffer.from(LOGO_LITOPROCESS_DATA_URL.slice(LOGO_LITOPROCESS_DATA_URL.indexOf(',') + 1), 'base64'),
  contentType: 'image/png',
  cid: LOGO_CID,
};

const FUENTE = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;

/** Botón para el link principal de un correo. */
export function botonCorreo(href: string, texto: string): SafeHtml {
  return html`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px">
  <tr>
    <td style="border-radius:6px;background:#1a237e">
      <a href="${href}" style="display:inline-block;padding:12px 22px;font-family:${FUENTE};font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px">${texto}</a>
    </td>
  </tr>
</table>`;
}

/**
 * Plantilla común de los correos: fondo blanco, logo arriba, contenido y pie discreto.
 * Usa tablas y estilos en línea porque es lo único que respetan todos los clientes de correo.
 */
export function layoutCorreo(contenido: SafeHtml, pie: SafeHtml): SafeHtml {
  return html`<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
  </head>
  <body style="margin:0;padding:0;background:#f5f6f8">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6f8;padding:32px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px">
            <tr>
              <td style="padding:32px 36px 8px">
                <img src="cid:${LOGO_CID}" alt="Litoprocess" width="163" height="32" style="display:block;border:0;width:163px;height:32px">
              </td>
            </tr>
            <tr>
              <td style="padding:16px 36px 28px;font-family:${FUENTE};font-size:15px;line-height:1.6;color:#1f2937">
                ${contenido}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 36px 28px;border-top:1px solid #f0f1f3;font-family:${FUENTE};font-size:12px;line-height:1.5;color:#6b7280">
                ${pie}
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0;font-family:${FUENTE};font-size:11px;color:#9ca3af">
            Correo automático del sistema CRECE · Litoprocess
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
