import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { UsersRepository } from './users.repository.js';

/** Crea el administrador inicial la primera vez que arranca la base de datos. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.config.get('ADMIN_EMAIL', { infer: true });
    const hash = await this.hasher.hash(this.config.get('ADMIN_PASSWORD', { infer: true }));
    const created = await this.users.createIfMissing(email, hash, 'admin');
    this.logger.log(created ? `Admin creado: ${email}` : `Admin ya existe: ${email}`);
  }
}
