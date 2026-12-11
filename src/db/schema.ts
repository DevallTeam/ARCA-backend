import { sql } from 'drizzle-orm';
import {
  boolean, doublePrecision, index, integer, pgTable, serial, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text().notNull().default('admin'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const devices = pgTable('devices', {
  id: uuid().primaryKey(),
  registrador: text(),
  appVersion: text('app_version'),
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
});

export const aidRecords = pgTable(
  'aid_records',
  {
    /** UUID generado en el telefono: hace idempotente el reintento de sincronizacion. */
    id: uuid().primaryKey(),
    deviceId: uuid('device_id').notNull().references(() => devices.id),
    registrador: text(),
    formVersion: text('form_version').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),

    evento: text().notNull(),
    punto: text().notNull(),
    sitio: text(),
    canton: text().notNull(),
    parroquia: text().notNull(),
    comunidad: text().notNull(),

    danoViv: text('dano_viv').notNull(),
    tenencia: text(),
    ubic: text().notNull(),
    bienes: text().array().notNull().default(sql`'{}'::text[]`),
    direccion: text(),

    medio: text().notNull(),
    afMv: text('af_mv').notNull(),
    perd: text().array().notNull().default(sql`'{}'::text[]`),

    nec: text().array().notNull(),
    obs: text(),

    /** Null cuando no recibio ayuda. */
    organizacion: text(),
    ayudaTipos: text('ayuda_tipos').array().notNull(),
    ayudaDetalle: text('ayuda_detalle'),
    /** Falso cuando `ayudaTipos` es solo `ninguna`; lo calcula el servidor. */
    recibioAyuda: boolean('recibio_ayuda').notNull().default(true),
    /** Lugar donde desea recibir la ayuda (opcional). `entregaMisma` = el mismo punto del GPS. */
    entregaMisma: boolean('entrega_misma'),
    entregaLat: doublePrecision('entrega_lat'),
    entregaLng: doublePrecision('entrega_lng'),
    entregaReferencia: text('entrega_referencia'),

    lat: doublePrecision().notNull(),
    lng: doublePrecision().notNull(),
    gpsAccuracy: doublePrecision('gps_accuracy'),
    gpsAt: timestamp('gps_at', { withTimezone: true }).notNull(),
    gpsMocked: boolean('gps_mocked'),
    /**
     * `lat`/`lng` son la ubicacion efectiva del registro. Si el registrador la corrigio en el mapa,
     * `ubicacionAjustada` es true y la lectura GPS real queda en `gpsLatOriginal`/`gpsLngOriginal`.
     */
    ubicacionAjustada: boolean('ubicacion_ajustada').notNull().default(false),
    gpsLatOriginal: doublePrecision('gps_lat_original'),
    gpsLngOriginal: doublePrecision('gps_lng_original'),

    idHogar: text('id_hogar').notNull(),
    clasif: text().notNull(),
    nPersonas: integer('n_personas').notNull(),
    nM5: integer('n_m5').notNull(),
    nNna: integer('n_nna').notNull(),
    nAm: integer('n_am').notNull(),
    nEmb: integer('n_emb').notNull(),
    nDisc: integer('n_disc').notNull(),
    nMujeres: integer('n_mujeres').notNull(),
    nDesap: integer('n_desap').notNull(),
    nFallec: integer('n_fallec').notNull(),
  },
  (t) => [
    index('aid_records_device_idx').on(t.deviceId, t.receivedAt),
    index('aid_records_created_idx').on(t.createdAt),
    index('aid_records_canton_idx').on(t.canton),
    index('aid_records_org_idx').on(t.organizacion),
  ],
);

export const recordPersons = pgTable(
  'record_persons',
  {
    id: serial().primaryKey(),
    recordId: uuid('record_id').notNull().references(() => aidRecords.id, { onDelete: 'cascade' }),
    /** 0 = jefe/a de hogar, 1.. = miembros. */
    position: integer().notNull(),
    docTipo: text('doc_tipo').notNull(),
    docNum: text('doc_num').notNull().default(''),
    cedOk: boolean('ced_ok'),
    nombres: text().notNull(),
    edad: integer().notNull(),
    grupoEdad: text('grupo_edad').notNull(),
    sexo: text().notNull(),
    cond: text().array().notNull().default(sql`'{}'::text[]`),
    celular: text(),
    estado: text(),
  },
  (t) => [
    index('record_persons_record_idx').on(t.recordId),
    index('record_persons_doc_idx').on(t.docNum),
  ],
);

export type AidRecordRow = typeof aidRecords.$inferSelect;
export type RecordPersonRow = typeof recordPersons.$inferSelect;
export type UserRow = typeof users.$inferSelect;
