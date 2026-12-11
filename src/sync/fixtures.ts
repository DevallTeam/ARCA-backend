import type { RecordInput } from './record.schema.js';

export const DEVICE = '11111111-1111-4111-8111-111111111111';
export const RECORD_ID = '22222222-2222-4222-8222-222222222222';

/** Registro valido minimo para pruebas. Devuelve una copia profunda para poder mutarla. */
export function validRecord(): Record<string, any> {
  return structuredClone({
    id: RECORD_ID,
    deviceId: DEVICE,
    registrador: 'Ana',
    formVersion: '1.0.0',
    startedAt: '2026-12-09T10:00:00-05:00',
    endedAt: '2026-12-09T10:10:00-05:00',
    createdAt: '2026-12-09T10:10:00-05:00',
    consent: 'si',
    context: { evento: 'inundacion', punto: 'vivienda', canton: '1301', parroquia: '130150', comunidad: 'Centro' },
    head: { docTipo: 'cedula', docNum: '1710034065', nombres: 'Maria Perez', edad: 34, sexo: 'mujer', cond: ['embarazada'], celular: '0991234567' },
    hayMas: 'si',
    members: [{ docTipo: 'cedula', docNum: '0926687856', nombres: 'Juan Perez', edad: 4, sexo: 'hombre', cond: ['ninguna'], estado: 'presente' }],
    vivienda: { danoViv: 'parcial', ubic: 'vivienda', bienes: ['ropa'] },
    medioVida: { medio: 'comercio', afMv: 'parcial', perd: ['local'] },
    necesidades: { nec: ['alimentos', 'agua'] },
    ayuda: { organizacion: 'Cruz Roja', tipos: ['alimentos'], detalle: '1 kit' },
    gps: { lat: -1.05, lng: -80.45, accuracy: 12.5, capturedAt: '2026-12-09T10:09:00-05:00' },
  }) as Record<string, any> & Partial<RecordInput>;
}
