import {
  ageGroup, classify, householdCounters, householdId, isValidCedula,
} from '../common/household.js';
import type { AidRecordRow, RecordPersonRow } from '../db/schema.js';
import type { PersonInput, RecordInput } from './record.schema.js';

type RecordInsert = typeof import('../db/schema.js').aidRecords.$inferInsert;
type PersonInsert = typeof import('../db/schema.js').recordPersons.$inferInsert;

const clean = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

/** Convierte el payload validado en filas. Los calculados se recalculan aqui: el servidor es la fuente confiable. */
export function toRows(r: RecordInput): { record: RecordInsert; persons: Omit<PersonInsert, 'recordId'>[] } {
  const counters = householdCounters(r.head, r.members);
  const perd = r.medioVida.afMv === 'ninguna' ? [] : r.medioVida.perd;
  const recibio = !r.ayuda.tipos.includes('ninguna');
  const ajuste = r.ubicacionAjustada ?? null;
  const record: RecordInsert = {
    id: r.id,
    deviceId: r.deviceId,
    registrador: clean(r.registrador),
    formVersion: r.formVersion,
    startedAt: new Date(r.startedAt),
    endedAt: new Date(r.endedAt),
    createdAt: new Date(r.createdAt),
    evento: r.context.evento,
    punto: r.context.punto,
    sitio: clean(r.context.sitio),
    canton: r.context.canton,
    parroquia: r.context.parroquia,
    comunidad: r.context.comunidad,
    danoViv: r.vivienda.danoViv,
    tenencia: r.vivienda.tenencia ?? null,
    ubic: r.vivienda.ubic,
    bienes: r.vivienda.bienes,
    direccion: clean(r.vivienda.direccion),
    medio: r.medioVida.medio,
    afMv: r.medioVida.afMv,
    perd,
    nec: r.necesidades.nec,
    obs: clean(r.necesidades.obs),
    organizacion: recibio ? clean(r.ayuda.organizacion) : null,
    ayudaTipos: r.ayuda.tipos,
    ayudaDetalle: recibio ? clean(r.ayuda.detalle) : null,
    recibioAyuda: recibio,
    ...toEntrega(r),
    lat: ajuste?.lat ?? r.gps.lat,
    lng: ajuste?.lng ?? r.gps.lng,
    gpsAccuracy: r.gps.accuracy ?? null,
    gpsAt: new Date(r.gps.capturedAt),
    gpsMocked: r.gps.mocked ?? null,
    ubicacionAjustada: ajuste != null,
    gpsLatOriginal: ajuste ? r.gps.lat : null,
    gpsLngOriginal: ajuste ? r.gps.lng : null,
    idHogar: householdId(r.head.docTipo === 'sin_doc' ? '' : r.head.docNum, r.id),
    clasif: classify(r.vivienda.danoViv, r.medioVida.afMv, r.vivienda.bienes),
    ...counters,
  };
  const persons = [r.head, ...r.members].map((p, i) => toPerson(p, i));
  return { record, persons };
}

/** Lugar de entrega. Si es "el mismo", se copia la ubicacion del registro (ajustada o GPS). */
function toEntrega(r: RecordInput) {
  const e = r.entrega;
  if (!e) return { entregaMisma: null, entregaLat: null, entregaLng: null, entregaReferencia: null };
  const here = r.ubicacionAjustada ?? r.gps;
  return {
    entregaMisma: e.mismaUbicacion,
    entregaLat: e.mismaUbicacion ? here.lat : (e.lat ?? null),
    entregaLng: e.mismaUbicacion ? here.lng : (e.lng ?? null),
    entregaReferencia: e.mismaUbicacion ? null : clean(e.referencia),
  };
}

function toPerson(p: PersonInput, position: number): Omit<PersonInsert, 'recordId'> {
  const docNum = p.docTipo === 'sin_doc' ? '' : p.docNum;
  return {
    position,
    docTipo: p.docTipo,
    docNum,
    cedOk: p.docTipo === 'cedula' ? isValidCedula(docNum) : null,
    nombres: p.nombres,
    edad: p.edad,
    grupoEdad: ageGroup(p.edad),
    sexo: p.sexo,
    cond: p.cond,
    celular: position === 0 ? (p.celular ?? null) : null,
    estado: position === 0 ? null : (p.estado ?? 'presente'),
  };
}

/** Reconstruye el payload del telefono (para restaurar al reinstalar la app). */
export function toPayload(row: AidRecordRow, persons: RecordPersonRow[]) {
  const sorted = [...persons].sort((a, b) => a.position - b.position);
  const person = (p: RecordPersonRow) => ({
    docTipo: p.docTipo,
    docNum: p.docNum,
    nombres: p.nombres,
    edad: p.edad,
    sexo: p.sexo,
    cond: p.cond,
    celular: p.celular,
    estado: p.estado,
  });
  const members = sorted.filter((p) => p.position > 0).map(person);
  return {
    id: row.id,
    deviceId: row.deviceId,
    registrador: row.registrador,
    formVersion: row.formVersion,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    consent: 'si',
    context: {
      evento: row.evento, punto: row.punto, sitio: row.sitio,
      canton: row.canton, parroquia: row.parroquia, comunidad: row.comunidad,
    },
    head: person(sorted[0]),
    hayMas: members.length > 0 ? 'si' : 'no',
    members,
    vivienda: {
      danoViv: row.danoViv, tenencia: row.tenencia, ubic: row.ubic,
      bienes: row.bienes, direccion: row.direccion,
    },
    medioVida: { medio: row.medio, afMv: row.afMv, perd: row.perd },
    necesidades: { nec: row.nec, obs: row.obs },
    ayuda: { organizacion: row.organizacion, tipos: row.ayudaTipos, detalle: row.ayudaDetalle },
    entrega: row.entregaMisma == null ? null : {
      mismaUbicacion: row.entregaMisma,
      lat: row.entregaMisma ? null : row.entregaLat,
      lng: row.entregaMisma ? null : row.entregaLng,
      referencia: row.entregaReferencia,
    },
    ubicacionAjustada: row.ubicacionAjustada ? { lat: row.lat, lng: row.lng } : null,
    gps: {
      lat: row.ubicacionAjustada ? (row.gpsLatOriginal ?? row.lat) : row.lat,
      lng: row.ubicacionAjustada ? (row.gpsLngOriginal ?? row.lng) : row.lng,
      accuracy: row.gpsAccuracy,
      capturedAt: row.gpsAt.toISOString(), mocked: row.gpsMocked,
    },
  };
}
