import { CATALOG } from './catalog.generated.js';

export { CATALOG };

type ListName = keyof typeof CATALOG;

/** Valores permitidos de una lista, en forma de tupla para `z.enum`. */
export function values<K extends ListName>(
  list: K,
): [string, ...string[]] {
  const items = CATALOG[list] as readonly { value: string }[];
  return items.map((i) => i.value) as [string, ...string[]];
}

/** Etiqueta legible de un valor; si no existe devuelve el valor tal cual. */
export function labelOf(list: ListName, value: string | null | undefined): string {
  if (!value) return '';
  const items = CATALOG[list] as readonly { value: string; label: string }[];
  return items.find((i) => i.value === value)?.label ?? value;
}

export function labelsOf(list: ListName, vals: readonly string[] | null | undefined): string {
  return (vals ?? []).map((v) => labelOf(list, v)).join(', ');
}

/** `parroquia` pertenece a `canton`. */
export function parroquiaBelongsTo(parroquia: string, canton: string): boolean {
  return CATALOG.parroquia.some((p) => p.value === parroquia && p.canton === canton);
}
