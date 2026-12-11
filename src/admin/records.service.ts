import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { aidRecords, devices, recordPersons } from '../db/schema.js';
import { buildWhere, type Filters } from './filters.js';

/** Registros vigentes distintos en que aparece un documento, y en cuantos de ellos recibio ayuda. */
const registrosExpr = sql<number>`count(distinct ${aidRecords.id})::int`;
const ayudasExpr = sql<number>`count(distinct ${aidRecords.id}) filter (where ${aidRecords.recibioAyuda})::int`;

export interface Repeats {
  vecesRegistrado: number;
  ayudasRecibidas: number;
}
/** Sin documento no se puede cruzar: cuenta como una sola vez. */
export const repeatsOf = (counts: Map<string, Repeats>, docNum: string | null | undefined, recibio = true): Repeats =>
  (docNum ? counts.get(docNum) : undefined) ?? { vecesRegistrado: 1, ayudasRecibidas: recibio ? 1 : 0 };

@Injectable()
export class RecordsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(f: Filters, page: number, pageSize: number) {
    const where = buildWhere(f);
    const [{ total }] = await this.db
      .select({ total: sql<number>`count(*)::int` })
      .from(aidRecords)
      .where(where);
    const rows = await this.db
      .select({
        id: aidRecords.id,
        createdAt: aidRecords.createdAt,
        receivedAt: aidRecords.receivedAt,
        registrador: aidRecords.registrador,
        deviceId: aidRecords.deviceId,
        evento: aidRecords.evento,
        canton: aidRecords.canton,
        parroquia: aidRecords.parroquia,
        comunidad: aidRecords.comunidad,
        organizacion: aidRecords.organizacion,
        ayudaTipos: aidRecords.ayudaTipos,
        recibioAyuda: aidRecords.recibioAyuda,
        clasif: aidRecords.clasif,
        idHogar: aidRecords.idHogar,
        nPersonas: aidRecords.nPersonas,
        lat: aidRecords.lat,
        lng: aidRecords.lng,
        jefeNombre: recordPersons.nombres,
        jefeDocTipo: recordPersons.docTipo,
        jefeDocNum: recordPersons.docNum,
      })
      .from(aidRecords)
      .innerJoin(recordPersons, and(eq(recordPersons.recordId, aidRecords.id), eq(recordPersons.position, 0)))
      .where(where)
      .orderBy(desc(aidRecords.createdAt), asc(aidRecords.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const counts = await this.aidCounts(rows.map((r) => r.jefeDocNum).filter(Boolean));
    return {
      items: rows.map((r) => ({ ...r, ...repeatsOf(counts, r.jefeDocNum, r.recibioAyuda) })),
      total,
      page,
      pageSize,
    };
  }

  private async aidCounts(docNums: string[]): Promise<Map<string, Repeats>> {
    if (docNums.length === 0) return new Map();
    const rows = await this.db
      .select({ docNum: recordPersons.docNum, vecesRegistrado: registrosExpr, ayudasRecibidas: ayudasExpr })
      .from(recordPersons)
      .innerJoin(aidRecords, eq(aidRecords.id, recordPersons.recordId))
      .where(and(isNull(aidRecords.deletedAt), inArray(recordPersons.docNum, docNums), ne(recordPersons.docTipo, 'sin_doc')))
      .groupBy(recordPersons.docNum);
    return new Map(rows.map(({ docNum, ...r }) => [docNum, r]));
  }

  async detail(id: string) {
    const [record] = await this.db
      .select({ r: aidRecords, deviceRegistrador: devices.registrador })
      .from(aidRecords)
      .innerJoin(devices, eq(devices.id, aidRecords.deviceId))
      .where(and(eq(aidRecords.id, id), isNull(aidRecords.deletedAt)))
      .limit(1);
    if (!record) throw new NotFoundException('Registro no encontrado');
    const persons = await this.db
      .select()
      .from(recordPersons)
      .where(eq(recordPersons.recordId, id))
      .orderBy(asc(recordPersons.position));
    const docs = persons.filter((p) => p.docTipo !== 'sin_doc' && p.docNum).map((p) => p.docNum);
    const counts = await this.aidCounts(docs);
    return {
      ...record.r,
      persons: persons.map((p) => ({ ...p, ...repeatsOf(counts, p.docNum, record.r.recibioAyuda) })),
    };
  }

  /** Todas las filas para exportar (sin paginar). */
  async exportRows(f: Filters) {
    const where = buildWhere(f);
    const records = await this.db.select().from(aidRecords).where(where).orderBy(desc(aidRecords.createdAt));
    const ids = records.map((r) => r.id);
    const persons = ids.length
      ? await this.db
          .select()
          .from(recordPersons)
          .where(inArray(recordPersons.recordId, ids))
          .orderBy(asc(recordPersons.recordId), asc(recordPersons.position))
      : [];
    const docs = persons.filter((p) => p.docTipo !== 'sin_doc' && p.docNum).map((p) => p.docNum);
    const counts = await this.aidCounts([...new Set(docs)]);
    return { records, persons, counts };
  }
}
