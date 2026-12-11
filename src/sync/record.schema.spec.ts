import { recordSchema } from './record.schema.js';
import { validRecord } from './fixtures.js';

const issues = (r: unknown) => {
  const res = recordSchema.safeParse(r);
  return res.success ? [] : res.error.issues.map((i) => `${i.path.join('.')}|${i.message}`);
};

describe('recordSchema', () => {
  it('acepta un registro valido', () => {
    expect(issues(validRecord())).toEqual([]);
  });

  it('exige consentimiento "si"', () => {
    const r = validRecord();
    r.consent = 'no';
    expect(issues(r).length).toBeGreaterThan(0);
  });

  it('rechaza parroquia que no pertenece al canton', () => {
    const r = validRecord();
    r.context.parroquia = '130850'; // Manta, no Portoviejo
    expect(issues(r).join()).toContain('context.parroquia');
  });

  it('cedula debe tener 10 digitos, pero un digito verificador malo se acepta (solo advertencia)', () => {
    const r = validRecord();
    r.head.docNum = '12345';
    expect(issues(r).join()).toContain('head.docNum');
    const ok = validRecord();
    ok.head.docNum = '1710034066'; // verificador incorrecto
    expect(issues(ok)).toEqual([]);
  });

  it('sin documento no exige numero', () => {
    const r = validRecord();
    r.head.docTipo = 'sin_doc';
    r.head.docNum = '';
    expect(issues(r)).toEqual([]);
  });

  it('rechaza documento repetido dentro del hogar', () => {
    const r = validRecord();
    r.members[0].docNum = r.head.docNum;
    expect(issues(r).join()).toContain('members.0.docNum');
  });

  it('hayMas y miembros deben ser coherentes', () => {
    const a = validRecord();
    a.members = [];
    expect(issues(a).join()).toContain('members');
    const b = validRecord();
    b.hayMas = 'no';
    expect(issues(b).join()).toContain('members');
  });

  it('"ninguna" no se combina con otras condiciones', () => {
    const r = validRecord();
    r.head.cond = ['ninguna', 'embarazada'];
    expect(issues(r).length).toBeGreaterThan(0);
  });

  it('exige organizacion, tipo de ayuda, necesidades y GPS', () => {
    for (const mutate of [
      (r: any) => (r.ayuda.organizacion = '  '),
      (r: any) => (r.ayuda.tipos = []),
      (r: any) => (r.necesidades.nec = []),
      (r: any) => delete r.gps,
      (r: any) => (r.gps.lat = 120),
      (r: any) => (r.head.edad = 116),
    ]) {
      const r = validRecord();
      mutate(r);
      expect(issues(r).length).toBeGreaterThan(0);
    }
  });

  it('"No recibió ayuda" no pide organizacion y no se combina con otros tipos', () => {
    const r = validRecord();
    r.ayuda = { tipos: ['ninguna'] };
    expect(issues(r)).toEqual([]);
    r.ayuda = { tipos: ['ninguna', 'alimentos'], organizacion: 'Cruz Roja' };
    expect(issues(r).join()).toContain('ayuda.tipos');
  });

  it('lugar de entrega: opcional, y si es otro lugar exige punto o referencia', () => {
    const r = validRecord();
    r.entrega = { mismaUbicacion: true };
    expect(issues(r)).toEqual([]);
    r.entrega = { mismaUbicacion: false };
    expect(issues(r).join()).toContain('entrega');
    r.entrega = { mismaUbicacion: false, referencia: 'Casa de la hermana, junto a la iglesia' };
    expect(issues(r)).toEqual([]);
    r.entrega = { mismaUbicacion: false, lat: -1.06 };
    expect(issues(r).join()).toContain('Latitud y longitud van juntas');
    r.entrega = { mismaUbicacion: false, lat: -1.06, lng: -80.46 };
    expect(issues(r)).toEqual([]);
  });
});
