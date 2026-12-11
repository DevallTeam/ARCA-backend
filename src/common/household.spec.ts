import { ageGroup, classify, householdCounters, householdId, isValidCedula } from './household.js';

describe('isValidCedula', () => {
  it('acepta cedulas con digito verificador correcto', () => {
    expect(isValidCedula('1710034065')).toBe(true);
    expect(isValidCedula('0926687856')).toBe(true);
  });
  it('rechaza digito incorrecto, largo incorrecto y no numericos', () => {
    expect(isValidCedula('1710034066')).toBe(false);
    expect(isValidCedula('171003406')).toBe(false);
    expect(isValidCedula('17100340650')).toBe(false);
    expect(isValidCedula('17100a4065')).toBe(false);
  });
});

describe('ageGroup', () => {
  it.each([
    [0, '00-04'], [4, '00-04'], [5, '05-11'], [11, '05-11'], [12, '12-17'],
    [17, '12-17'], [18, '18-29'], [29, '18-29'], [30, '30-64'], [64, '30-64'], [65, '65+'], [115, '65+'],
  ])('%i -> %s', (age, group) => {
    expect(ageGroup(age)).toBe(group);
  });
});

describe('classify', () => {
  it('damnificado por vivienda no habitable, destruida o medio de vida total', () => {
    expect(classify('no_hab_temp', 'ninguna', [])).toBe('damnificado');
    expect(classify('total', 'ninguna', [])).toBe('damnificado');
    expect(classify('sin_dano', 'total', [])).toBe('damnificado');
  });
  it('afectado por dano parcial, afectacion parcial o bienes perdidos', () => {
    expect(classify('parcial', 'ninguna', [])).toBe('afectado');
    expect(classify('sin_dano', 'parcial', [])).toBe('afectado');
    expect(classify('sin_dano', 'ninguna', ['ropa'])).toBe('afectado');
  });
  it('sin afectacion si no hay nada o solo "ninguno"', () => {
    expect(classify('sin_dano', 'ninguna', [])).toBe('sin_afectacion');
    expect(classify('sin_dano', 'ninguna', ['ninguno'])).toBe('sin_afectacion');
  });
});

describe('householdCounters', () => {
  it('cuenta jefe y miembros', () => {
    const head = { edad: 70, sexo: 'mujer', cond: ['discapacidad'] };
    const members = [
      { edad: 3, sexo: 'hombre', cond: ['ninguna'], estado: 'presente' },
      { edad: 30, sexo: 'mujer', cond: ['embarazada'], estado: 'desaparecido' },
      { edad: 10, sexo: 'hombre', cond: ['ninguna'], estado: 'fallecido' },
    ];
    expect(householdCounters(head, members)).toEqual({
      nPersonas: 4, nMiembros: 3, nM5: 1, nNna: 2, nAm: 1,
      nEmb: 1, nDisc: 1, nMujeres: 2, nDesap: 1, nFallec: 1,
    });
  });
});

describe('householdId', () => {
  it('usa el documento o un codigo SD-', () => {
    expect(householdId('1710034065', 'abcdef12-0000')).toBe('1710034065');
    expect(householdId(null, 'abcdef12-0000')).toBe('SD-abcdef12');
    expect(householdId('', 'abcdef12-0000')).toBe('SD-abcdef12');
  });
});
