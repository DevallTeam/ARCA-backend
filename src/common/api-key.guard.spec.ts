import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiKeyGuard, SKIP_API_KEY } from './api-key.guard.js';

const KEY = 'una-clave-de-prueba-larga-123';
const config = { get: () => KEY } as never;

function ctx(headers: Record<string, string | string[]>, skip = false): ExecutionContext {
  const handler = () => undefined;
  if (skip) Reflect.defineMetadata(SKIP_API_KEY, true, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('ApiKeyGuard', () => {
  const guard = new ApiKeyGuard(config, new Reflector());

  it('deja pasar con la clave correcta', () => {
    expect(guard.canActivate(ctx({ 'x-api-key': KEY }))).toBe(true);
  });

  it.each([[{}], [{ 'x-api-key': '' }], [{ 'x-api-key': 'otra' }], [{ 'x-api-key': KEY + 'x' }]])(
    'responde 401 si falta o es incorrecta (%j)',
    (headers) => {
      expect(() => guard.canActivate(ctx(headers))).toThrow(UnauthorizedException);
    },
  );

  it('no exige la clave en rutas marcadas con @SkipApiKey', () => {
    expect(guard.canActivate(ctx({}, true))).toBe(true);
  });
});
