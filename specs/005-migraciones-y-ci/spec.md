# Spec 005 — Migraciones versionadas y CI

| Campo | Valor |
|---|---|
| Estado | 📝 Propuesta |
| Fecha | 2026-12-17 |
| Requisitos PRD | RNF-02, RNF-07 |
| PR / commits | — |

## 1. Contexto

El esquema vive en 3 archivos SQL sueltos (`supabase-schema.sql`, `supabase-libros-schema.sql`, `supabase-migration-security-loans.sql`) sin orden explícito. No hay linter, tests ni CI. `netlify.toml` fija Node 18 (fuera de soporte).

## 2. Requisitos (EARS)

- **R1.** El esquema deberá poder recrearse desde cero aplicando `supabase/migrations/*.sql` en orden lexicográfico.
- **R2.** Cuando se abre un PR, el CI deberá ejecutar `npm ci`, lint y `npm run build`.
- **R3.** Si el build o el lint fallan, entonces el PR deberá marcarse como fallido.
- **R4.** El proyecto deberá usar Node 22 LTS en build y CI.

## 3. Diseño

- `supabase/migrations/20260101000000_esquema_base.sql`, `…_libros.sql`, `…_seguridad_stock.sql` (contenido actual, sin cambios).
- `.github/workflows/ci.yml` con Node 22.
- ESLint (flat config) + `eslint-plugin-react-hooks`.
- Vitest para utilidades puras (habilita tests de spec 002).

## 4. Tareas

- [ ] T1 Mover SQL a `supabase/migrations/`; actualizar README.
- [ ] T2 ESLint + script `lint`.
- [ ] T3 Workflow de CI.
- [ ] T4 Node 22 en `netlify.toml` y `.nvmrc`.

## 5. Criterios de aceptación

- [ ] CA1 `supabase db reset` en local recrea el esquema sin errores.
- [ ] CA2 Un PR con error de sintaxis falla en CI.

## 6. Riesgos y rollback

Sin impacto en producción (solo tooling). Las migraciones ya aplicadas no se re-ejecutan.
