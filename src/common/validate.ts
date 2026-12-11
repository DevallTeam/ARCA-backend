import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

/** Valida y transforma (coerce/default) un objeto de query o params; 400 con los motivos si falla. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException(result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`.replace(/^: /, '')));
  }
  return result.data;
}
