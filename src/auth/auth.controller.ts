import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, PasswordHasher, Public, TokenService } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { UsersRepository, type User } from './users.repository.js';

const loginSchema = z.object({ email: z.email(), password: z.string().min(1).max(200) });
type Login = z.infer<typeof loginSchema>;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Inicia sesión del administrador y devuelve un token Bearer' })
  async login(@Body({ schema: loginSchema }) body: Login) {
    const found = await this.users.findCredentials(body.email);
    // verify() compara contra un hash falso si no hay cuenta: el tiempo no revela qué correos existen.
    const valid = await this.hasher.verify(body.password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (this.hasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.hasher.hash(body.password));
    }
    const token = await this.tokens.issue(found.user.id, { method: 'password' });
    return { accessToken: token.accessToken, expiresIn: token.expiresIn, user: toPublic(found.user) };
  }

  @Get('me')
  @ApiOperation({ summary: 'Usuario autenticado' })
  me(@CurrentUser() user: User) {
    return toPublic(user);
  }
}

function toPublic(user: User) {
  return { id: user.id, email: user.email, role: user.role };
}
