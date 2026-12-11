/** Reglas de negocio puras del formulario (espejo de las formulas del XLSForm). */

export type AgeGroup = '00-04' | '05-11' | '12-17' | '18-29' | '30-64' | '65+';
export type Classification = 'damnificado' | 'afectado' | 'sin_afectacion';

/** Verificacion del digito de la cedula ecuatoriana (misma formula del XLSForm). */
export function isValidCedula(num: string): boolean {
  if (!/^[0-9]{10}$/.test(num)) return false;
  const d = num.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    if (i % 2 === 0) {
      const x = d[i] * 2;
      sum += x > 9 ? x - 9 : x;
    } else {
      sum += d[i];
    }
  }
  return (10 - (sum % 10)) % 10 === d[9];
}

export function ageGroup(age: number): AgeGroup {
  if (age < 5) return '00-04';
  if (age < 12) return '05-11';
  if (age < 18) return '12-17';
  if (age < 30) return '18-29';
  if (age < 65) return '30-64';
  return '65+';
}

export function classify(
  danoViv: string,
  afMv: string,
  bienes: readonly string[],
): Classification {
  if (danoViv === 'no_hab_temp' || danoViv === 'total' || afMv === 'total') return 'damnificado';
  const lostGoods = bienes.length > 0 && !bienes.includes('ninguno');
  if (danoViv === 'parcial' || afMv === 'parcial' || lostGoods) return 'afectado';
  return 'sin_afectacion';
}

export interface PersonLike {
  edad: number;
  sexo: string;
  cond: readonly string[];
  estado?: string | null;
}

export interface HouseholdCounters {
  nPersonas: number;
  nMiembros: number;
  nM5: number;
  nNna: number;
  nAm: number;
  nEmb: number;
  nDisc: number;
  nMujeres: number;
  nDesap: number;
  nFallec: number;
}

export function householdCounters(head: PersonLike, members: readonly PersonLike[]): HouseholdCounters {
  const all = [head, ...members];
  return {
    nPersonas: all.length,
    nMiembros: members.length,
    nM5: all.filter((p) => p.edad < 5).length,
    nNna: all.filter((p) => p.edad < 18).length,
    nAm: all.filter((p) => p.edad >= 65).length,
    nEmb: all.filter((p) => p.cond.includes('embarazada')).length,
    nDisc: all.filter((p) => p.cond.includes('discapacidad')).length,
    nMujeres: all.filter((p) => p.sexo === 'mujer').length,
    nDesap: members.filter((p) => p.estado === 'desaparecido').length,
    nFallec: members.filter((p) => p.estado === 'fallecido').length,
  };
}

/** Codigo del hogar: documento del jefe, o `SD-` + 8 primeros caracteres del uuid. */
export function householdId(headDocNum: string | null | undefined, recordId: string): string {
  return headDocNum ? headDocNum : `SD-${recordId.slice(0, 8)}`;
}
