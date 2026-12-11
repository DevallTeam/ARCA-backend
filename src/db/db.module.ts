import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import type { Env } from '../config/env.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<Env, true>) => {
        const db = drizzle({ connection: config.get('DATABASE_URL', { infer: true }) });
        // Instancia unica en docker compose: migrar al arrancar deja el esquema listo antes de la primera peticion.
        await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
        return { db };
      },
    }),
  ],
})
export class DbModule {}
