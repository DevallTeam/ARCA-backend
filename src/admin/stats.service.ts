import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { aidRecords } from '../db/schema.js';
import { buildWhere, TZ, type Filters } from './filters.js';

// Literal (no parametro): Postgres exige que SELECT y GROUP BY sean la misma expresion.
const TZ_LITERAL = sql.raw(`'${TZ}'`);

export interface Bucket {
  key: string;
  count: number;
}

@Injectable()
export class StatsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private async groupBy(column: ReturnType<typeof sql>, where: ReturnType<typeof buildWhere>, limit = 50): Promise<Bucket[]> {
    const rows = await this.db
      .select({ key: sql<string>`${column}`, count: sql<number>`count(*)::int` })
      .from(aidRecords)
      .where(where)
      .groupBy(column)
      .orderBy(sql`count(*) desc`, column)
      .limit(limit);
    return rows;
  }

  private async unnest(column: ReturnType<typeof sql>, where: ReturnType<typeof buildWhere>): Promise<Bucket[]> {
    const result = await this.db.execute<{ key: string; count: number }>(
      sql`select k as key, count(*)::int as count
          from ${aidRecords}, unnest(${column}) as k
          where ${where}
          group by k order by count desc, k`,
    );
    return result.rows;
  }

  async stats(f: Filters) {
    const where = buildWhere(f);
    const [totals] = await this.db
      .select({
        registros: sql<number>`count(*)::int`,
        registrosSinAyuda: sql<number>`count(*) filter (where not ${aidRecords.recibioAyuda})::int`,
        personas: sql<number>`coalesce(sum(${aidRecords.nPersonas}), 0)::int`,
        organizaciones: sql<number>`count(distinct lower(${aidRecords.organizacion}))::int`,
        dispositivos: sql<number>`count(distinct ${aidRecords.deviceId})::int`,
        menores5: sql<number>`coalesce(sum(${aidRecords.nM5}), 0)::int`,
        menores18: sql<number>`coalesce(sum(${aidRecords.nNna}), 0)::int`,
        mayores65: sql<number>`coalesce(sum(${aidRecords.nAm}), 0)::int`,
        embarazadas: sql<number>`coalesce(sum(${aidRecords.nEmb}), 0)::int`,
        discapacidad: sql<number>`coalesce(sum(${aidRecords.nDisc}), 0)::int`,
        mujeres: sql<number>`coalesce(sum(${aidRecords.nMujeres}), 0)::int`,
        desaparecidos: sql<number>`coalesce(sum(${aidRecords.nDesap}), 0)::int`,
        fallecidos: sql<number>`coalesce(sum(${aidRecords.nFallec}), 0)::int`,
      })
      .from(aidRecords)
      .where(where);

    // Registro repetido: la persona aparece en 2+ registros. Ayuda repetida: recibio ayuda en 2+ de ellos.
    const dup = await this.db.execute<{ registro: number; ayuda: number }>(sql`
      select count(*)::int as registro, count(*) filter (where a > 1)::int as ayuda from (
        select count(distinct aid_records.id) filter (where aid_records.recibio_ayuda) as a
        from record_persons p join aid_records on aid_records.id = p.record_id
        where ${where} and p.doc_tipo <> 'sin_doc' and p.doc_num <> ''
        group by p.doc_tipo, p.doc_num having count(distinct aid_records.id) > 1
      ) t`);

    const day = sql`to_char((${aidRecords.createdAt} AT TIME ZONE ${TZ_LITERAL})::date, 'YYYY-MM-DD')`;
    const byDay = await this.db
      .select({ key: sql<string>`${day}`, count: sql<number>`count(*)::int` })
      .from(aidRecords)
      .where(and(where))
      .groupBy(day)
      .orderBy(day);

    return {
      totals: {
        ...totals,
        personasConRegistroMultiple: dup.rows[0]?.registro ?? 0,
        personasConAyudaMultiple: dup.rows[0]?.ayuda ?? 0,
      },
      porClasificacion: await this.groupBy(sql`${aidRecords.clasif}`, where),
      porCanton: await this.groupBy(sql`${aidRecords.canton}`, where),
      porEvento: await this.groupBy(sql`${aidRecords.evento}`, where),
      porOrganizacion: await this.groupBy(
        sql`${aidRecords.organizacion}`,
        and(where, isNotNull(aidRecords.organizacion))!,
        15,
      ),
      porDia: byDay,
      porNecesidad: await this.unnest(sql`${aidRecords.nec}`, where),
      porTipoAyuda: await this.unnest(sql`${aidRecords.ayudaTipos}`, where),
    };
  }
}
