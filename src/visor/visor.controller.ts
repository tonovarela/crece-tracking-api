import { Controller, Get, Header } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Publico } from '../common/api-key.guard.js';

// public/ en la raíz del proyecto: src/visor/ y dist/visor/ quedan a la misma profundidad.
// Se lee al cargar el módulo: si el archivo no llegó al despliegue, la app no arranca.
const INDEX_HTML = readFileSync(
  resolve(import.meta.dirname, '..', '..', 'public', 'index.html'),
  'utf8',
);

/**
 * Visor web del PDF de campaña (SPEC 04). La página es pública; la API key se escribe en ella
 * y viaja en `?api_key=` al endpoint 4.
 */
@Publico()
@Controller()
export class VisorController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-cache')
  @Header('Referrer-Policy', 'no-referrer')
  index(): string {
    return INDEX_HTML;
  }
}
