import {
  BadRequestException, Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { parseInput } from '../common/validate.js';
import { SyncService } from './sync.service.js';
import { syncBatchSchema } from './record.schema.js';

const deviceId = z.uuid();
type Batch = z.infer<typeof syncBatchSchema>;

function requireDevice(header: string | undefined): string {
  const parsed = deviceId.safeParse(header);
  if (!parsed.success) throw new BadRequestException('Cabecera x-device-id (UUID) obligatoria');
  return parsed.data;
}

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
  after: z.uuid().optional(),
});

@ApiTags('sync')
@ApiHeader({ name: 'x-device-id', required: true, description: 'UUID del dispositivo' })
@Public() // Estas rutas no usan sesión: las protege la API key global y el UUID del dispositivo.
@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get('ping')
  @ApiOperation({ summary: 'Comprueba que el servidor responde y la API key es válida' })
  ping() {
    return { ok: true, serverTime: new Date().toISOString() };
  }

  @Post('records')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Recibe un lote de registros (máx. 100)',
    description:
      'Idempotente: reenviar un registro ya guardado devuelve `duplicate`. Cada registro tiene su propio resultado: `created`, `duplicate` o `rejected` (con motivos).',
  })
  async upload(
    @Headers('x-device-id') device: string | undefined,
    @Headers('x-app-version') appVersion: string | undefined,
    @Body({ schema: syncBatchSchema }) body: Batch,
  ) {
    const results = await this.sync.ingest(requireDevice(device), body.records, appVersion?.slice(0, 20));
    return { results };
  }

  @Delete('records/:id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Elimina (borrado lógico) un registro propio. Idempotente.' })
  async remove(
    @Headers('x-device-id') device: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { id, status: await this.sync.remove(requireDevice(device), id) };
  }

  @Get('records')
  @ApiOperation({ summary: 'Registros vigentes del dispositivo (restauración al reinstalar)' })
  list(
    @Headers('x-device-id') device: string | undefined,
    @Query() query: Record<string, string>,
  ) {
    const q = parseInput(listQuery, query);
    return this.sync.list(requireDevice(device), q.limit, q.after);
  }
}
