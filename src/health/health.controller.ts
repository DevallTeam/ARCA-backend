import { Controller, Get } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '@nestjs/authentication';
import { sql } from 'drizzle-orm';
import { SkipThrottle } from '@nestjs/throttler';
import { SkipApiKey } from '../common/api-key.guard.js';
import type { Database } from '../db/database.js';

@ApiTags('health')
@Public()
@SkipApiKey()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    await this.db.execute(sql`select 1`);
    return { status: 'ready' };
  }
}
