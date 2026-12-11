# backend-app-ayuda

API de la app **Registro de ayudas humanitarias**. La app móvil (repo `front-app-ayuda`) registra a las familias
sin internet y envía los registros cuando hay conexión. Este servicio los recibe, los guarda y alimenta el panel
de administración.

**Stack:** NestJS 12 (ESM) · PostgreSQL 17 · Drizzle ORM · Zod · Vitest · Docker.

---

## 1. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Docker + Docker Compose | reciente | Levantar API y base de datos (lo único imprescindible) |
| Node.js | 24 | Desarrollo local, pruebas |
| pnpm | 10 | Gestor de paquetes (`npm i -g pnpm`) |
| Python | 3.11+ | Solo para regenerar el catálogo de opciones |

## 2. Levantar en 1 minuto

```bash
git clone git@github.com:DevallTeam/backend-app-ayuda.git
cd backend-app-ayuda
cp .env.example .env          # opcional en desarrollo; obligatorio en producción
docker compose up -d --build
```

Al arrancar, la API:
1. aplica las migraciones de `drizzle/` (idempotente),
2. crea el administrador si no existe (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).

Comprueba que está viva:

| URL | Qué es |
|---|---|
| `http://localhost:3000/health` | El proceso responde |
| `http://localhost:3000/ready` | La base de datos responde |
| `http://localhost:3000/docs` | Documentación interactiva (Scalar) |
| `http://localhost:3000/openapi.json` | Contrato OpenAPI |

Ver logs: `docker compose logs -f api` · Parar: `docker compose down` (añade `-v` para **borrar** la base de datos).

## 3. Variables de entorno

Se leen de `.env` (ver `.env.example`). `docker-compose.yml` trae valores de desarrollo por defecto.

| Variable | Descripción |
|---|---|
| `APP_API_KEY` | Clave que la app móvil envía en `x-api-key`. Debe coincidir con `API_KEY` de la app. |
| `JWT_SECRET` | Firma de los tokens del admin. Mínimo 32 caracteres. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que se crea al primer arranque. |
| `POSTGRES_PASSWORD` | Contraseña de la base de datos. |
| `API_PORT` | Puerto publicado (3000 por defecto). |
| `CORS_ORIGINS` | Orígenes permitidos, separados por coma (vacío = ninguno). |

> **Antes de desplegar cambia `APP_API_KEY`, `JWT_SECRET`, `ADMIN_PASSWORD` y `POSTGRES_PASSWORD`.**
> Nunca subas el archivo `.env` al repositorio (ya está en `.gitignore`).

## 4. Seguridad

- **Toda** petición necesita la cabecera `x-api-key`; sin ella responde **401**.
- Las rutas `/sync/*` necesitan además `x-device-id` (UUID que genera cada teléfono).
- Las rutas `/admin/*` necesitan `Authorization: Bearer <token>` obtenido en `POST /auth/login`. El panel es **solo lectura**.

## 5. Endpoints

### Sincronización (app del registrador)

| Endpoint | Uso |
|---|---|
| `GET /sync/ping` | Comprueba conexión y API key |
| `POST /sync/records` | Lote de hasta 100 registros. Idempotente por `id` (UUID creado en el teléfono). Respuesta por registro: `created`, `duplicate` o `rejected` |
| `GET /sync/records` | Registros vigentes del dispositivo (para restaurar tras reinstalar) |
| `DELETE /sync/records/:id` | Borrado lógico; solo el dispositivo dueño puede borrar |

El servidor **recalcula** la clasificación del hogar y los contadores; no confía en lo que envía el teléfono.

### Administración (solo lectura)

| Endpoint | Uso |
|---|---|
| `POST /auth/login` | Devuelve el token del admin |
| `GET /admin/stats` | Resumen: totales, sin ayuda, repetidos, por cantón… |
| `GET /admin/records` · `/admin/records/:id` | Lista y detalle |
| `GET /admin/duplicates` · `/admin/duplicates/:docTipo/:docNum` | Personas registradas más de una vez |
| `GET /admin/export.xlsx` | Exportación a Excel |

Filtros comunes: `q, canton, parroquia, evento, organizacion, clasif, deviceId, from, to`.

## 6. Reglas de negocio importantes

- **Registro repetido:** una persona (jefe/a de hogar o miembro) cuyo documento aparece en más de un registro vigente.
  El detalle distingue si recibió ayuda en más de un registro o solo está registrada dos veces.
- **Sin ayuda:** el tipo de ayuda `ninguna` va solo; en ese caso organización y detalle quedan vacíos.
- **Lugar de entrega:** `entrega.mismaUbicacion = true` usa el punto del registro; si es `false` llega un punto propio y/o una referencia.
- **Ubicación ajustada a mano:** si el registrador corrige su ubicación en el mapa, llega `ubicacionAjustada {lat,lng}`.
  Se guarda como ubicación del registro (`lat`, `lng`) con `ubicacion_ajustada = true`, y la lectura del GPS se
  conserva en `gps_lat_original` / `gps_lng_original` para auditoría.
- **Opciones del formulario:** `docs/catalog.json` es la fuente única. La app móvil lleva una copia;
  si cambias una opción aquí, actualízala también allí.

## 7. Estructura

```
src/
  main.ts              arranque (puerto, docs, CORS)
  app.module.ts        módulo raíz
  config/env.ts        validación de variables de entorno (Zod)
  db/                  esquema Drizzle y conexión
  common/              guard de API key, validación, cálculo del hogar
  catalog/             opciones del formulario (generado desde docs/catalog.json)
  sync/                recepción de registros: schema Zod -> mapper -> servicio
  auth/                login del admin y siembra inicial
  admin/               estadísticas, listados, repetidos, exportación Excel
  health/              /health y /ready
drizzle/               migraciones SQL (se aplican solas al arrancar)
docs/                  formulario original (Excel) y catalog.json
scripts/               smoke test y generador del catálogo
test/                  prueba e2e
```

Las pruebas unitarias viven junto al código como `*.spec.ts`.

## 8. Desarrollo

```bash
pnpm install
pnpm test                    # pruebas unitarias (Vitest)
pnpm test:e2e                # e2e
npx tsc --noEmit             # tipos
pnpm lint                    # oxlint
node scripts/smoke.mjs       # prueba integral contra la pila levantada con Docker
```

El proyecto es **ESM**: los imports relativos terminan en `.js` y los mocks son `vi.fn()`.

### Cambiar la base de datos

1. Edita `src/db/schema.ts`.
2. Genera la migración: `pnpm exec drizzle-kit generate --name <cambio>`.
3. Revisa el SQL generado en `drizzle/` y súbelo junto con el cambio.
4. `docker compose up -d --build` la aplica al arrancar.

### Regenerar el catálogo de opciones

```bash
python -I -X utf8 scripts/generate_catalog.py   # lee docs/*.xlsx y escribe docs/catalog.json
```

## 9. Conectar la app móvil en desarrollo

1. Teléfono y PC en la **misma red Wi-Fi**.
2. Averigua la IP de la PC (`ipconfig` en Windows) y ponla en `config/dev.json` de la app:
   `"BASE_URL": "http://<IP>:3000"`, con `"API_KEY"` igual a `APP_API_KEY`.
3. Si el teléfono no conecta: revisa que el puerto 3000 esté permitido en el firewall y que
   `http://<IP>:3000/health` abra desde el navegador del teléfono.

## 10. Despliegue

- Usa `docker compose up -d --build` en el servidor con un `.env` propio (claves nuevas).
- Pon la API detrás de HTTPS (proxy inverso: Caddy, Nginx o Traefik). La app de producción no permite HTTP.
- Respalda el volumen de PostgreSQL con regularidad (`pg_dump`).

## 11. Problemas frecuentes

| Síntoma | Causa probable |
|---|---|
| `401` en todas las rutas | Falta `x-api-key` o no coincide con `APP_API_KEY` |
| `rejected` al sincronizar | El registro no pasa la validación Zod; el motivo viene en la respuesta |
| `role "postgres" does not exist` al usar psql | Usa el usuario del contenedor: `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'` |
| La app dice "Sin conexión" | Wi-Fi apagado, IP de la PC cambió o firewall bloqueando el puerto |
