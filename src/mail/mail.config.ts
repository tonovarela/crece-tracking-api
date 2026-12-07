import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileMailTransport, SmtpTransport, type MailModuleOptions } from '@nestjs/mail';
import type { Env } from '../config/env.js';

/**
 * Transporte según MAIL_TRANSPORT:
 * - file (desarrollo): cada correo se escribe como .eml en MAIL_DIRECTORY y no sale de la máquina.
 * - smtp (producción): SMTP_URL, p. ej. smtps://noreply%40litoprocess.com:password@smtp.gmail.com:465
 */
export function opcionesCorreo(config: ConfigService<Env, true>): MailModuleOptions {
  const transporte = config.get('MAIL_TRANSPORT', { infer: true });
  const redireccion = redireccionCorreo(config);
  if (redireccion.length > 0) {
    new Logger('Correo').warn(`Modo desarrollo: todos los correos se envían solo a ${redireccion.join(', ')}`);
  }
  return {
    transport:
      transporte === 'smtp'
        ? new SmtpTransport({ url: config.get('SMTP_URL', { infer: true })!, pool: true })
        : new FileMailTransport({ directory: config.get('MAIL_DIRECTORY', { infer: true }) }),
    from: config.get('MAIL_FROM', { infer: true }),
    replyTo: config.get('MAIL_REPLY_TO', { infer: true }),
  };
}

/** Direcciones a las que se redirige todo correo: MAIL_REDIRIGIR_A, solo con NODE_ENV=development. */
export function redireccionCorreo(config: ConfigService<Env, true>): string[] {
  if (config.get('NODE_ENV', { infer: true }) !== 'development') return [];
  return config.get('MAIL_REDIRIGIR_A', { infer: true }) ?? [];
}
