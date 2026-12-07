import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Error de negocio con el mismo campo `mensaje` que respondía CRECE, pero ahora con
 * el código HTTP correcto (R6). Así quien ya lee `mensaje` sigue funcionando.
 */
export class ErrorNegocio extends HttpException {
  constructor(status: HttpStatus, mensaje: string, detalle?: Record<string, unknown>) {
    super({ statusCode: status, mensaje, ...detalle }, status);
  }
}

export const noEncontrado = (mensaje: string, detalle?: Record<string, unknown>) =>
  new ErrorNegocio(HttpStatus.NOT_FOUND, mensaje, detalle);

export const conflicto = (mensaje: string, detalle?: Record<string, unknown>) =>
  new ErrorNegocio(HttpStatus.CONFLICT, mensaje, detalle);

export const noProcesable = (mensaje: string, detalle?: Record<string, unknown>) =>
  new ErrorNegocio(HttpStatus.UNPROCESSABLE_ENTITY, mensaje, detalle);

export const mensajeDeError = (error: unknown): string =>
  error instanceof HttpException
    ? String((error.getResponse() as { mensaje?: string }).mensaje ?? error.message)
    : error instanceof Error
      ? error.message
      : String(error);
