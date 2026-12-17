# Spec 003 — Roles en base de datos

| Campo | Valor |
|---|---|
| Estado | 📝 Propuesta |
| Fecha | 2026-12-17 |
| Requisitos PRD | RF-12, RNF-01 |
| PR / commits | — |

## 1. Contexto

El email del admin está en dos lugares (`src/App.jsx:25` y `is_library_admin()` en SQL): dos fuentes de verdad, un solo admin posible. Además, todo usuario Google que no sea admin se considera "estudiante" por descarte (`src/App.jsx:118`).

## 2. Requisitos (EARS)

- **R1.** El sistema deberá obtener el rol del usuario desde la tabla `roles`, no desde constantes del código.
- **R2.** El sistema deberá admitir más de un administrador.
- **R3.** Cuando un usuario autenticado no tiene fila en `roles`, el sistema deberá tratarlo como `visitante`.
- **R4.** Solo un admin deberá poder modificar la tabla `roles`.
- **R5.** El frontend deberá consultar el rol vía RPC `mi_rol()`; la UI solo oculta, RLS protege.

## 3. Diseño

```sql
create table public.roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rol text not null check (rol in ('admin', 'estudiante')),
  created_at timestamptz default now()
);
alter table public.roles enable row level security;

create or replace function public.is_library_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.roles where user_id = auth.uid() and rol = 'admin');
$$;

create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select rol from public.roles where user_id = auth.uid()), 'visitante');
$$;
```

- Semilla: insertar el admin actual por email desde `auth.users` (una vez).
- Frontend: eliminar `ADMIN_EMAIL`; `handleSession` llama a `supabase.rpc('mi_rol')`.

## 4. Tareas

- [ ] T1 Migración SQL (tabla, políticas, funciones, semilla).
- [ ] T2 Reemplazar `ADMIN_EMAIL` por RPC en `App.jsx`.
- [ ] T3 Actualizar `AGENTS.md` y README.

## 5. Criterios de aceptación

- [ ] CA1 Admin actual sigue accediendo tras la migración.
- [ ] CA2 Agregar un segundo admin con un `insert` le da acceso sin redeploy.
- [ ] CA3 `grep -r "@gmail.com" src/` no devuelve resultados.

## 6. Riesgos y rollback

Riesgo: quedar sin admin si la semilla falla. Ejecutar la semilla **antes** de reemplazar `is_library_admin()`, en la misma transacción. Rollback: restaurar la versión por email de la función.
