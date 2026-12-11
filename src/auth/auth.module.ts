import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { AdminJwtAuth } from './admin-jwt.provider.js';
import { AuthController } from './auth.controller.js';
import { SeedService } from './seed.service.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          ttl: config.get('JWT_TTL', { infer: true }),
        },
        refreshToken: false,
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [UsersRepository, AdminJwtAuth, SeedService],
  exports: [UsersRepository],
})
export class AuthModule {}
