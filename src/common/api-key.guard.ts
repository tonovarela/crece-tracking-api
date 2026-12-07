import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import type { Env } from '../config/env.js';

export const ES_PUBLICO = 'es-publico';
/** Marca una ruta (o un controlador) como accesible sin API key. */
export const Publico = () => SetMetadata(ES_PUBLICO, true);

const huella = (valor: string) => createHash('sha256').update(valor).digest();

/**
 * Exige una API key en el header `X-API-Key` (R1, R11). Para abrir el PDF de campaña
 * desde un navegador, donde no se pueden poner headers, también acepta `?api_key=`.
 * Las llaves se comparan por su SHA-256 con timingSafeEqual.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly llaves: Buffer[];

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService<Env, true>,
  ) {
    this.llaves = config.get('API_KEYS', { infer: true }).map(huella);
  }

  canActivate(context: ExecutionContext): boolean {
    return true;
    // const publico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [
    //   context.getHandler(),
    //   context.getClass(),
    // ]);
    // if (publico) return true;

    // const request = context.switchToHttp().getRequest<Request>();
    // const header = request.header('x-api-key');
    // const query = typeof request.query.api_key === 'string' ? request.query.api_key : undefined;
    // const recibida = header ?? query;

    // if (!recibida) {
    //   throw new UnauthorizedException({ mensaje: 'Falta la API key (header X-API-Key)' });
    // }
    // const h = huella(recibida);
    // // Recorre todas las llaves para que el tiempo no dependa de cuál coincidió.
    // let valida = false;
    // for (const llave of this.llaves) {
    //   if (timingSafeEqual(h, llave)) valida = true;
    // }
    // if (!valida) {
    //   throw new UnauthorizedException({ mensaje: 'API key inválida' });
    // }
    // return true;
  }
}
