import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { parseInput } from '../common/validate.js';
import { DuplicatesService } from './duplicates.service.js';
import { ExportService } from './export.service.js';
import { filtersSchema, pagingSchema } from './filters.js';
import { RecordsService } from './records.service.js';
import { StatsService } from './stats.service.js';

const listQuery = filtersSchema.extend(pagingSchema.shape);
const dupQuery = listQuery.extend({ tipo: z.enum(['registro', 'ayuda']).default('registro') });
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Solo lectura: no hay endpoints para crear, editar ni borrar desde el panel. */
@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly records: RecordsService,
    private readonly stats: StatsService,
    private readonly duplicates: DuplicatesService,
    private readonly exporter: ExportService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Indicadores y datos para gráficos (acepta los mismos filtros que el listado)' })
  getStats(@Query() query: Record<string, string>) {
    return this.stats.stats(parseInput(filtersSchema, query));
  }

  @Get('records')
  @ApiOperation({ summary: 'Listado paginado y filtrable de registros' })
  list(@Query() query: Record<string, string>) {
    const { page, pageSize, ...f } = parseInput(listQuery, query);
    return this.records.list(f, page, pageSize);
  }

  @Get('records/:id')
  @ApiOperation({ summary: 'Detalle de un registro con sus personas' })
  detail(@Param('id') id: string) {
    return this.records.detail(parseInput(z.uuid(), id));
  }

  @Get('duplicates')
  @ApiOperation({
    summary: 'Personas registradas más de una vez (cruce por documento). tipo=ayuda: solo quienes recibieron ayuda más de una vez',
  })
  dupList(@Query() query: Record<string, string>) {
    const { page, pageSize, tipo, ...f } = parseInput(dupQuery, query);
    return this.duplicates.list(f, page, pageSize, tipo);
  }

  @Get('duplicates/:docTipo/:docNum')
  @ApiOperation({ summary: 'Historial de registros de una persona, indicando si recibió ayuda en cada uno' })
  dupHistory(
    @Param('docTipo') docTipo: string,
    @Param('docNum') docNum: string,
  ) {
    return this.duplicates.history(
      parseInput(z.enum(['cedula', 'otro_doc']), docTipo),
      parseInput(z.string().min(1).max(20), docNum),
    );
  }

  @Get('export.xlsx')
  @ApiOperation({ summary: 'Exporta a Excel (Registros, Personas y Registros repetidos) con los filtros dados' })
  async export(@Query() query: Record<string, string>) {
    const buffer = await this.exporter.build(parseInput(filtersSchema, query));
    const stamp = new Date().toISOString().slice(0, 10);
    return new StreamableFile(buffer, {
      type: XLSX,
      disposition: `attachment; filename="registro-ayudas-${stamp}.xlsx"`,
    });
  }
}
