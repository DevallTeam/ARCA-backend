import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Env } from '../config/env.js';

export const SKIP_API_KEY = 'skipApiKey';
/** Rutas que no exigen la clave de la app (health checks). */
export const SkipApiKey = () => SetMetadata(SKIP_API_KEY, true);

const digest = (v: string) => createHash('sha256').update(v).digest();

/** Guard global: toda peticion debe traer `x-api-key` igual a APP_API_KEY, si no es 401. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly expected: Buffer;

  constructor(
    config: ConfigService<Env, true>,
    private readonly reflector: Reflector,
  ) {
    this.expected = digest(config.get('APP_API_KEY', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(SKIP_API_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    const given = req.headers['x-api-key'];
    const key = Array.isArray(given) ? given[0] : given;
    // Se comparan hashes de largo fijo para que timingSafeEqual no filtre el tamaño de la clave.
    if (!key || !timingSafeEqual(digest(key), this.expected)) {
      throw new UnauthorizedException('API key inválida o ausente');
    }
    return true;
  }
}
