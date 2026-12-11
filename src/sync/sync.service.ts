import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { aidRecords, devices, recordPersons } from '../db/schema.js';
import { toPayload, toRows } from './record.mapper.js';
import { recordSchema } from './record.schema.js';

export type SyncStatus = 'created' | 'duplicate' | 'rejected';
export interface SyncResult {
  id: string | null;
  status: SyncStatus;
  errors?: string[];
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(@InjectDrizzle() private readonly db: Database) {}

  async touchDevice(deviceId: string, registrador?: string | null, appVersion?: string | null): Promise<void> {
    await this.db
      .insert(devices)
      .values({ id: deviceId, registrador: registrador ?? null, appVersion: appVersion ?? null })
      .onConflictDoUpdate({
        target: devices.id,
        set: {
          lastSeenAt: sql`now()`,
          registrador: sql`coalesce(${registrador ?? null}, ${devices.registrador})`,
          appVersion: sql`coalesce(${appVersion ?? null}, ${devices.appVersion})`,
        },
      });
  }

  /**
   * Cada registro se valida y guarda por separado: uno malo no frena al resto del lote.
   * El `id` lo genera el telefono; `ON CONFLICT DO NOTHING` hace que reintentar nunca duplique.
   */
  async ingest(deviceId: string, raw: unknown[], appVersion?: string | null): Promise<SyncResult[]> {
    const firstName = pickRegistrador(raw);
    await this.touchDevice(deviceId, firstName, appVersion);
    const results: SyncResult[] = [];
    for (const item of raw) {
      results.push(await this.ingestOne(deviceId, item));
    }
    return results;
  }

  private async ingestOne(deviceId: string, item: unknown): Promise<SyncResult> {
    const parsed = recordSchema.safeParse(item);
    const rawId = typeof (item as { id?: unknown })?.id === 'string' ? (item as { id: string }).id : null;
    if (!parsed.success) {
      return {
        id: rawId,
        status: 'rejected',
        errors: parsed.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`),
      };
    }
    const data = parsed.data;
    if (data.deviceId !== deviceId) {
      return { id: data.id, status: 'rejected', errors: ['deviceId no coincide con la cabecera x-device-id'] };
    }
    try {
      const { record, persons } = toRows(data);
      return await this.db.transaction(async (tx) => {
        const inserted = await tx.insert(aidRecords).values(record).onConflictDoNothing().returning({ id: aidRecords.id });
        if (inserted.length === 0) return { id: data.id, status: 'duplicate' as const };
        await tx.insert(recordPersons).values(persons.map((p) => ({ ...p, recordId: data.id })));
        return { id: data.id, status: 'created' as const };
      });
    } catch (error) {
      // Error inesperado (BD caida, etc.): se informa como fallo transitorio para que la app reintente.
      this.logger.error(`No se pudo guardar el registro ${data.id}`, error instanceof Error ? error.stack : String(error));
      throw error;
    }
  }

  /** Borrado logico e idempotente; solo el dispositivo dueño puede borrar. */
  async remove(deviceId: string, id: string): Promise<'deleted' | 'not_found'> {
    const rows = await this.db
      .update(aidRecords)
      .set({ deletedAt: sql`now()` })
      .where(and(eq(aidRecords.id, id), eq(aidRecords.deviceId, deviceId), isNull(aidRecords.deletedAt)))
      .returning({ id: aidRecords.id });
    if (rows.length > 0) return 'deleted';
    const [existing] = await this.db
      .select({ deletedAt: aidRecords.deletedAt })
      .from(aidRecords)
      .where(and(eq(aidRecords.id, id), eq(aidRecords.deviceId, deviceId)))
      .limit(1);
    return existing ? 'deleted' : 'not_found';
  }

  /** Registros vigentes del dispositivo, para restaurar tras reinstalar. Paginado por cursor (id). */
  async list(deviceId: string, limit: number, after?: string) {
    const rows = await this.db
      .select()
      .from(aidRecords)
      .where(and(eq(aidRecords.deviceId, deviceId), isNull(aidRecords.deletedAt), after ? gt(aidRecords.id, after) : undefined))
      .orderBy(asc(aidRecords.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const persons = page.length
      ? await this.db.select().from(recordPersons).where(inArray(recordPersons.recordId, page.map((r) => r.id)))
      : [];
    const items = page.map((r) => toPayload(r, persons.filter((p) => p.recordId === r.id)));
    return { items, nextCursor: rows.length > limit ? page[page.length - 1].id : null };
  }
}

function pickRegistrador(raw: unknown[]): string | null {
  for (const r of raw) {
    const name = (r as { registrador?: unknown })?.registrador;
    if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 80);
  }
  return null;
}
