# Spec 005 — Migraciones versionadas y CI

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada (2026-12-19) |
| Fecha | 2026-12-17 (propuesta) · 2026-12-19 (aprobada e implementada) |
| Requisitos PRD | RNF-02, RNF-07 |

## 1. Contexto

El esquema vivía en 12 archivos SQL sueltos en la raíz, sin orden explícito: el orden real solo estaba en `tests/sql/run.sh` y en la memoria de quien los aplicó. No había lint ni CI: `npm test`, `npm run build` y las pruebas SQL dependían de que alguien se acordara de correrlos. `netlify.toml` fijaba Node 18 (fuera de soporte).

## 2. Requisitos (EARS)

- **R1.** El esquema deberá poder recrearse desde cero aplicando `supabase/migrations/*.sql` en orden lexicográfico.
- **R2.** Cuando se abre o actualiza un PR (y en cada push a `main`), el CI deberá ejecutar `npm ci`, lint, tests, build y las pruebas SQL.
- **R3.** Si el lint (errores), los tests, el build o una prueba SQL fallan, entonces el PR deberá marcarse como fallido.
- **R4.** El proyecto deberá usar Node 22 LTS en build y CI.
- **R5.** Si una migración falla al aplicarse en las pruebas, entonces el script deberá terminar con error (no ocultarlo).

## 3. Diseño

- `supabase/migrations/AAAAMMDDhhmmss_nombre.sql`: formato del CLI de Supabase. Los 12 archivos se movieron con `git mv` (historia conservada) en el orden en que se aplicaron en producción. Solo cambiaron comentarios con rutas; ninguna sentencia.
- **Producción no se toca:** todo ya está aplicado. Desde ahora, una migración nueva = un archivo nuevo con timestamp posterior (regla 7), que se aplica en el SQL Editor y se prueba en CI.
- `tests/sql/run.sh`:
  - primero recrea una base limpia aplicando `supabase/migrations/*.sql` en orden (R1);
  - después corre el flujo de pruebas existente (datos de ejemplo, idempotencia, aislación, etc.);
  - la función `aplicar` reemplaza los `| grep -v NOTICE || true`, que ocultaban migraciones fallidas (R5).
- `.github/workflows/ci.yml`, con dos jobs (R2, R3):
  - `app`: `npm ci`, `lint`, `test`, `build`. Usa Node desde `.nvmrc` (22) y caché de npm.
  - `sql`: servicio `postgres:16` + `tests/sql/run.sh`.
- ESLint 9 (flat config, `eslint.config.js`) con `@eslint/js` recomendado, `react` y `react-hooks`:
  - los **errores** son bugs probables y rompen el CI;
  - `exhaustive-deps` queda como **aviso**: son 12 casos de carga inicial con funciones no memoizadas, que se resuelven con `useCrud` (spec 004).
- Node 22: `.nvmrc`, `engines.node` (Vercel lo respeta) y `netlify.toml`.

**Desvío:** CA1 decía `supabase db reset`. El proyecto no usa el CLI de Supabase en local; la prueba equivalente es `run.sh` contra Postgres 16 con el stub de `auth`, que es lo mismo que corre el CI.

## 4. Tareas

- [x] T1 Mover SQL a `supabase/migrations/`; actualizar `AGENTS.md`, `README.md`, `INICIO-RAPIDO.md`, `RESUMEN.md` y `run.sh`.
- [x] T2 ESLint + script `lint`.
- [x] T3 Workflow de CI.
- [x] T4 Node 22 en `netlify.toml`, `.nvmrc` y `engines`.

## 5. Criterios de aceptación

- [x] CA1 `tests/sql/run.sh` recrea el esquema desde cero sin errores ("OK R1: … 12 migraciones").
- [x] CA2 Un error de sintaxis falla. Probado en local: agregar `selec 1;` a una migración hace que `run.sh` termine con código 1. En CI lo confirma el primer PR.
- [x] CA3 `npm run lint` sin errores (12 avisos conocidos), `npm test` (77) y `npm run build` pasan con Node 22.

## 6. Riesgos y rollback

Sin impacto en producción (solo tooling y rutas de archivos). Rollback: revertir el PR.
