import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiKeyGuard } from './api-key.guard.js';

const LLAVE = 'llave-de-prueba-con-mas-de-24-caracteres';

function contexto(headers: Record<string, string>, query: Record<string, string> = {}, publico = false) {
  const reflector = { getAllAndOverride: () => publico } as unknown as Reflector;
  const config = { get: () => [LLAVE] } as any;
  const guard = new ApiKeyGuard(reflector, config);
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ header: (n: string) => headers[n.toLowerCase()], query }),
    }),
  } as unknown as ExecutionContext;
  return () => guard.canActivate(ctx);
}

describe('ApiKeyGuard', () => {
  it('acepta la llave en el header X-API-Key', () => {
    expect(contexto({ 'x-api-key': LLAVE })()).toBe(true);
  });

  it('acepta la llave en ?api_key=', () => {
    expect(contexto({}, { api_key: LLAVE })()).toBe(true);
  });

  it('rechaza sin llave o con una llave incorrecta', () => {
    expect(contexto({})).toThrow(UnauthorizedException);
    expect(contexto({ 'x-api-key': 'otra-llave-cualquiera-de-24-chars' })).toThrow(UnauthorizedException);
  });

  it('deja pasar las rutas marcadas con @Publico()', () => {
    expect(contexto({}, {}, true)()).toBe(true);
  });
});
