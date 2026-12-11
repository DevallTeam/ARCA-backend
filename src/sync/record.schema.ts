import { z } from 'zod';
import { parroquiaBelongsTo, values } from '../catalog/catalog.js';

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);
const iso = z.iso.datetime({ offset: true });
const multi = (list: Parameters<typeof values>[0], noneValue: string) =>
  z
    .array(z.enum(values(list)))
    .max(20)
    .refine((v) => new Set(v).size === v.length, 'No repetir opciones')
    .refine((v) => !(v.includes(noneValue) && v.length > 1), `«${noneValue}» no se combina con otras`);

export const personSchema = z
  .object({
    docTipo: z.enum(values('doc')),
    docNum: text(20).default(''),
    nombres: required(120),
    edad: z.number().int().min(0).max(115),
    sexo: z.enum(values('sexo')),
    cond: multi('cond', 'ninguna').default(['ninguna']),
    celular: z.string().regex(/^09[0-9]{8}$/, 'Debe iniciar con 09 y tener 10 dígitos').optional().nullable(),
    estado: z.enum(values('estado')).optional().nullable(),
  })
  .superRefine((p, ctx) => {
    if (p.docTipo === 'sin_doc') return;
    if (!p.docNum) {
      ctx.addIssue({ code: 'custom', path: ['docNum'], message: 'Documento obligatorio' });
    } else if (p.docTipo === 'cedula' && !/^[0-9]{10}$/.test(p.docNum)) {
      ctx.addIssue({ code: 'custom', path: ['docNum'], message: 'La cédula debe tener 10 dígitos' });
    } else if (p.docTipo === 'otro_doc' && !/^[A-Za-z0-9-]{3,20}$/.test(p.docNum)) {
      ctx.addIssue({ code: 'custom', path: ['docNum'], message: 'Documento no válido' });
    }
  });
export type PersonInput = z.infer<typeof personSchema>;

export const recordSchema = z
  .object({
    id: z.uuid(),
    deviceId: z.uuid(),
    registrador: text(80).optional().nullable(),
    formVersion: required(20),
    startedAt: iso,
    endedAt: iso,
    createdAt: iso,
    consent: z.literal('si'),
    context: z.object({
      evento: z.enum(values('evento')),
      punto: z.enum(values('punto')),
      sitio: text(120).optional().nullable(),
      canton: z.enum(values('canton')),
      parroquia: z.enum(values('parroquia')),
      comunidad: required(120),
    }),
    head: personSchema,
    hayMas: z.enum(values('si_no')),
    members: z.array(personSchema).max(40).default([]),
    vivienda: z.object({
      danoViv: z.enum(values('dano_viv')),
      tenencia: z.enum(values('tenencia')).optional().nullable(),
      ubic: z.enum(values('ubic')),
      bienes: multi('bienes', 'ninguno').default([]),
      direccion: text(300).optional().nullable(),
    }),
    medioVida: z.object({
      medio: z.enum(values('medio')),
      afMv: z.enum(values('af_mv')),
      perd: multi('perd', 'ninguna').default([]),
    }),
    necesidades: z.object({
      nec: multi('nec', 'ninguna').min(1),
      obs: text(1000).optional().nullable(),
    }),
    ayuda: z.object({
      /** Obligatoria si recibio ayuda; se ignora si `tipos` es `['ninguna']`. */
      organizacion: text(120).optional().nullable(),
      tipos: multi('ayuda', 'ninguna').min(1),
      detalle: text(500).optional().nullable(),
    }),
    /** Donde desea recibir la ayuda. Opcional: los registros anteriores no lo traen. */
    entrega: z
      .object({
        mismaUbicacion: z.boolean(),
        lat: z.number().min(-90).max(90).optional().nullable(),
        lng: z.number().min(-180).max(180).optional().nullable(),
        referencia: text(300).optional().nullable(),
      })
      .optional()
      .nullable(),
    /** Punto corregido a mano en el mapa; `gps` sigue siendo la lectura real del telefono. */
    ubicacionAjustada: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .optional()
      .nullable(),
    gps: z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracy: z.number().min(0).max(100000).optional().nullable(),
      capturedAt: iso,
      mocked: z.boolean().optional().nullable(),
    }),
  })
  .superRefine((r, ctx) => {
    const recibio = !r.ayuda.tipos.includes('ninguna');
    if (recibio && !r.ayuda.organizacion?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['ayuda', 'organizacion'], message: 'Indique la organización que entregó la ayuda' });
    }
    const e = r.entrega;
    if (e) {
      const hasLat = e.lat != null;
      if (hasLat !== (e.lng != null)) {
        ctx.addIssue({ code: 'custom', path: ['entrega'], message: 'Latitud y longitud van juntas' });
      }
      if (!e.mismaUbicacion && !hasLat && !e.referencia?.trim()) {
        ctx.addIssue({ code: 'custom', path: ['entrega'], message: 'Indique el lugar de entrega (punto en el mapa o referencia)' });
      }
    }
    if (!parroquiaBelongsTo(r.context.parroquia, r.context.canton)) {
      ctx.addIssue({ code: 'custom', path: ['context', 'parroquia'], message: 'La parroquia no pertenece al cantón' });
    }
    if (r.hayMas === 'si' && r.members.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['members'], message: 'Indicó más personas pero no agregó miembros' });
    }
    if (r.hayMas === 'no' && r.members.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['members'], message: 'Hay miembros pero indicó que vive solo/a' });
    }
    const seen = new Set<string>();
    if (r.head.docNum) seen.add(r.head.docNum);
    r.members.forEach((m, i) => {
      if (!m.docNum) return;
      if (seen.has(m.docNum)) {
        ctx.addIssue({ code: 'custom', path: ['members', i, 'docNum'], message: 'Documento repetido dentro del hogar' });
      }
      seen.add(m.docNum);
    });
  });
export type RecordInput = z.infer<typeof recordSchema>;

export const syncBatchSchema = z.object({
  /** Se valida cada registro por separado para que uno malo no tumbe el lote. */
  records: z.array(z.unknown()).min(1).max(100),
});
