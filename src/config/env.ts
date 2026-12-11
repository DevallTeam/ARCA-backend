import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1).default('postgres://helper:helper@localhost:5432/helper'),
  /** Clave compartida con la app movil: sin ella toda peticion recibe 401. */
  APP_API_KEY: z.string().min(16, 'APP_API_KEY debe tener al menos 16 caracteres'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_TTL: z.string().default('12h'),
  ADMIN_EMAIL: z.email().default('admin@admin.com'),
  ADMIN_PASSWORD: z.string().min(1).default('123Root'),
  /** Origenes permitidos por CORS, separados por coma. Vacio = ninguno (la app movil no lo necesita). */
  CORS_ORIGINS: z.string().default(''),
});
export type Env = z.infer<typeof envSchema>;
