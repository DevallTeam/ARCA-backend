import { toPayload, toRows } from './record.mapper.js';
import { recordSchema } from './record.schema.js';
import { validRecord } from './fixtures.js';
import type { AidRecordRow, RecordPersonRow } from '../db/schema.js';

describe('toRows', () => {
  const parsed = recordSchema.parse(validRecord());
  const { record, persons } = toRows(parsed);

  it('recalcula contadores y clasificacion en el servidor', () => {
    expect(record).toMatchObject({
      idHogar: '1710034065', clasif: 'afectado', nPersonas: 2, nM5: 1, nNna: 1, nEmb: 1, nMujeres: 1,
    });
  });

  it('genera filas de personas con jefe en posicion 0 y cedula validada', () => {
    expect(persons.map((p) => p.position)).toEqual([0, 1]);
    expect(persons[0]).toMatchObject({ cedOk: true, grupoEdad: '30-64', celular: '0991234567', estado: null });
    expect(persons[1]).toMatchObject({ grupoEdad: '00-04', estado: 'presente' });
  });

  it('marca cedOk=false con digito malo y null si no es cedula; limpia perdidas si no hay afectacion', () => {
    const r = validRecord();
    r.head.docNum = '1710034066';
    r.members[0].docTipo = 'otro_doc';
    r.members[0].docNum = 'AB123456';
    r.medioVida = { medio: 'comercio', afMv: 'ninguna', perd: ['local'] };
    const out = toRows(recordSchema.parse(r));
    expect(out.persons[0].cedOk).toBe(false);
    expect(out.persons[1].cedOk).toBeNull();
    expect(out.record.perd).toEqual([]);
  });

  it('sin documento genera codigo SD- y no guarda numero', () => {
    const r = validRecord();
    r.head.docTipo = 'sin_doc';
    r.head.docNum = 'basura';
    const out = toRows(recordSchema.parse(r));
    expect(out.record.idHogar).toBe('SD-22222222');
    expect(out.persons[0].docNum).toBe('');
  });
});

describe('toPayload', () => {
  it('reconstruye el payload original (ida y vuelta)', () => {
    const parsed = recordSchema.parse(validRecord());
    const { record, persons } = toRows(parsed);
    const row = { ...record, receivedAt: new Date(), deletedAt: null } as unknown as AidRecordRow;
    const personRows = persons.map((p, i) => ({ id: i, recordId: record.id, ...p })) as unknown as RecordPersonRow[];
    const payload = toPayload(row, personRows);
    expect(recordSchema.safeParse(payload).success).toBe(true);
    expect(payload.head.nombres).toBe('Maria Perez');
    expect(payload.members).toHaveLength(1);
  });
});

describe('ayuda y lugar de entrega', () => {
  it('sin ayuda: recibioAyuda=false y sin organizacion aunque venga escrita', () => {
    const r = validRecord();
    r.ayuda = { tipos: ['ninguna'], organizacion: 'X', detalle: 'y' };
    const { record } = toRows(recordSchema.parse(r));
    expect(record).toMatchObject({ recibioAyuda: false, organizacion: null, ayudaDetalle: null });
  });

  it('con ayuda: recibioAyuda=true; sin lugar de entrega quedan nulos', () => {
    const { record } = toRows(recordSchema.parse(validRecord()));
    expect(record).toMatchObject({ recibioAyuda: true, organizacion: 'Cruz Roja', entregaMisma: null, entregaLat: null });
  });

  it('entrega en el mismo lugar copia el GPS; en otro lugar guarda su punto y referencia', () => {
    const r = validRecord();
    r.entrega = { mismaUbicacion: true, referencia: 'ignorada' };
    expect(toRows(recordSchema.parse(r)).record).toMatchObject({
      entregaMisma: true, entregaLat: -1.05, entregaLng: -80.45, entregaReferencia: null,
    });
    r.entrega = { mismaUbicacion: false, lat: -1.1, lng: -80.5, referencia: ' Junto al parque ' };
    expect(toRows(recordSchema.parse(r)).record).toMatchObject({
      entregaMisma: false, entregaLat: -1.1, entregaLng: -80.5, entregaReferencia: 'Junto al parque',
    });
  });
});

describe('ubicacion ajustada a mano', () => {
  it('sin ajuste: la ubicacion es el GPS y no hay lectura original aparte', () => {
    const { record } = toRows(recordSchema.parse(validRecord()));
    expect(record).toMatchObject({
      lat: -1.05, lng: -80.45, ubicacionAjustada: false, gpsLatOriginal: null, gpsLngOriginal: null,
    });
  });

  it('con ajuste: lat/lng son el punto elegido, se guarda el GPS real y la entrega "misma" usa el ajuste', () => {
    const r = validRecord();
    r.ubicacionAjustada = { lat: -1.2, lng: -80.6 };
    r.entrega = { mismaUbicacion: true };
    const parsed = recordSchema.parse(r);
    const { record, persons } = toRows(parsed);
    expect(record).toMatchObject({
      lat: -1.2, lng: -80.6, ubicacionAjustada: true, gpsLatOriginal: -1.05, gpsLngOriginal: -80.45,
      entregaLat: -1.2, entregaLng: -80.6,
    });

    // Restaurar en el telefono devuelve el GPS real y el ajuste por separado.
    const row = { ...record, receivedAt: new Date(), deletedAt: null } as unknown as AidRecordRow;
    const personRows = persons.map((p, i) => ({ id: i, recordId: record.id, ...p })) as unknown as RecordPersonRow[];
    const payload = toPayload(row, personRows);
    expect(recordSchema.safeParse(payload).success).toBe(true);
    expect(payload.gps).toMatchObject({ lat: -1.05, lng: -80.45 });
    expect(payload.ubicacionAjustada).toEqual({ lat: -1.2, lng: -80.6 });
  });
});
