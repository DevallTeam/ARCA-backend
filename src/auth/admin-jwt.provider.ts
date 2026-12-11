import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { UsersRepository, type User } from './users.repository.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}

@Injectable()
export class AdminJwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  /** Se carga el usuario en cada peticion: un admin borrado pierde acceso de inmediato. */
  async validate({ sub }: JwtClaims): Promise<User | null> {
    if (!sub) return null;
    const user = await this.users.findById(sub);
    return user?.role === 'admin' ? user : null;
  }
}
