import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { aidRecords, recordPersons } from '../db/schema.js';
import { buildWhere, type Filters } from './filters.js';

const normalize = <T extends { primera: Date | string; ultima: Date | string }>(d: T) => ({
  ...d,
  primera: new Date(d.primera).toISOString(),
  ultima: new Date(d.ultima).toISOString(),
});

/**
 * Personas (jefe o miembro) cuyo documento aparece en mas de un registro vigente.
 * `registros` = veces registrada; `ayudas` = registros en que si recibio ayuda. Estar registrada dos veces
 * no implica haber recibido dos ayudas: `tipo = 'ayuda'` deja solo a quienes recibieron mas de una.
 * Solo se cruza por documento: quien no tiene (`sin_doc`) no se puede identificar y se excluye.
 */
export type RepeatKind = 'registro' | 'ayuda';
@Injectable()
export class DuplicatesService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private groupQuery(f: Filters, tipo: RepeatKind) {
    const records = sql<number>`count(distinct ${aidRecords.id})::int`;
    const ayudas = sql<number>`count(distinct ${aidRecords.id}) filter (where ${aidRecords.recibioAyuda})::int`;
    return this.db
      .select({
        docTipo: recordPersons.docTipo,
        docNum: recordPersons.docNum,
        nombres: sql<string>`min(${recordPersons.nombres})`,
        registros: records.as('registros'),
        ayudas: ayudas.as('ayudas'),
        organizaciones: sql<string[]>`coalesce(array_agg(distinct ${aidRecords.organizacion}) filter (where ${aidRecords.organizacion} is not null), '{}')`,
        cantones: sql<string[]>`array_agg(distinct ${aidRecords.canton})`,
        primera: sql<Date>`min(${aidRecords.createdAt})`,
        ultima: sql<Date>`max(${aidRecords.createdAt})`,
      })
      .from(recordPersons)
      .innerJoin(aidRecords, eq(aidRecords.id, recordPersons.recordId))
      .where(and(buildWhere(f), ne(recordPersons.docTipo, 'sin_doc'), ne(recordPersons.docNum, '')))
      .groupBy(recordPersons.docTipo, recordPersons.docNum)
      .having(tipo === 'ayuda' ? sql`${ayudas} > 1` : sql`${records} > 1`);
  }

  async list(f: Filters, page: number, pageSize: number, tipo: RepeatKind = 'registro') {
    const sub = this.groupQuery(f, tipo).as('g');
    const [{ total }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(sub);
    const items = await this.groupQuery(f, tipo)
      .orderBy(desc(sql`ayudas`), desc(sql`registros`), desc(sql`max(${aidRecords.createdAt})`))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return { items: items.map(normalize), total, page, pageSize };
  }

  async all(f: Filters) {
    return (await this.groupQuery(f, 'registro').orderBy(desc(sql`ayudas`), desc(sql`registros`))).map(normalize);
  }

  /** Cada entrega que recibio una persona, con su organizacion y fecha. */
  async history(docTipo: string, docNum: string) {
    return this.db
      .select({
        recordId: aidRecords.id,
        createdAt: aidRecords.createdAt,
        organizacion: aidRecords.organizacion,
        ayudaTipos: aidRecords.ayudaTipos,
        ayudaDetalle: aidRecords.ayudaDetalle,
        recibioAyuda: aidRecords.recibioAyuda,
        canton: aidRecords.canton,
        parroquia: aidRecords.parroquia,
        registrador: aidRecords.registrador,
        deviceId: aidRecords.deviceId,
        comoJefe: sql<boolean>`${recordPersons.position} = 0`,
        nombres: recordPersons.nombres,
      })
      .from(recordPersons)
      .innerJoin(aidRecords, eq(aidRecords.id, recordPersons.recordId))
      .where(and(isNull(aidRecords.deletedAt), eq(recordPersons.docTipo, docTipo), eq(recordPersons.docNum, docNum)))
      .orderBy(asc(aidRecords.createdAt));
  }
}
