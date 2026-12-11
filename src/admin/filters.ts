import { and, eq, exists, gte, ilike, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { aidRecords, recordPersons } from '../db/schema.js';

export const TZ = 'America/Guayaquil';

const day = z.iso.date();
export const filtersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  canton: z.string().optional(),
  parroquia: z.string().optional(),
  evento: z.string().optional(),
  organizacion: z.string().trim().max(120).optional(),
  clasif: z.enum(['damnificado', 'afectado', 'sin_afectacion']).optional(),
  deviceId: z.uuid().optional(),
  from: day.optional(),
  to: day.optional(),
});
export type Filters = z.infer<typeof filtersSchema>;

export const pagingSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Condiciones comunes a listado, estadisticas y exportacion. Siempre excluye eliminados. */
export function buildWhere(f: Filters): SQL {
  const conds: (SQL | undefined)[] = [isNull(aidRecords.deletedAt)];
  if (f.canton) conds.push(eq(aidRecords.canton, f.canton));
  if (f.parroquia) conds.push(eq(aidRecords.parroquia, f.parroquia));
  if (f.evento) conds.push(eq(aidRecords.evento, f.evento));
  if (f.clasif) conds.push(eq(aidRecords.clasif, f.clasif));
  if (f.deviceId) conds.push(eq(aidRecords.deviceId, f.deviceId));
  if (f.organizacion) conds.push(ilike(aidRecords.organizacion, `%${escapeLike(f.organizacion)}%`));
  // Fechas por dia local de Ecuador, hasta el final del dia "to".
  if (f.from) conds.push(gte(aidRecords.createdAt, sql`(${f.from}::date)::timestamp AT TIME ZONE ${TZ}`));
  if (f.to) conds.push(lt(aidRecords.createdAt, sql`((${f.to}::date + 1)::timestamp) AT TIME ZONE ${TZ}`));
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    conds.push(
      or(
        ilike(aidRecords.comunidad, like),
        ilike(aidRecords.organizacion, like),
        ilike(aidRecords.idHogar, like),
        ilike(aidRecords.registrador, like),
        exists(
          sql`(select 1 from ${recordPersons} where ${recordPersons.recordId} = ${aidRecords.id}
            and (${recordPersons.nombres} ilike ${like} or ${recordPersons.docNum} ilike ${like}))`,
        ),
      ),
    );
  }
  return and(...conds) as SQL;
}
