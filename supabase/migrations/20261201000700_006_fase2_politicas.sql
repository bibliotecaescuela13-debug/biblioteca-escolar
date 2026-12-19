-- Spec 006 — Multi-biblioteca. FASE 2: POLÍTICAS.
--
-- Aplicar una vez en el SQL Editor de Supabase, DESPUÉS de supabase/migrations/20261201000600_006_fase1_expandir.sql.
-- Idempotente: se puede volver a ejecutar sin efectos secundarios.
--
-- Qué hace:
--   1. `membresias` pasa a ser la ÚNICA fuente de roles: is_library_admin() y mi_rol()
--      (que usa el frontend actual) ahora leen membresias. La tabla `roles` queda sin uso.
--   2. RLS por biblioteca: cada admin lee y escribe solo filas de sus bibliotecas (R5).
--      El super admin NO lee datos personales (R10).
--   3. `biblioteca_id NOT NULL` en todas las tablas (R4). El default a Mariano Moreno se
--      mantiene hasta que se publique el frontend nuevo (se quita en la fase 4).
--   4. Claves foráneas compuestas: un préstamo, servicio o asistencia no puede mezclar
--      filas de dos bibliotecas (R6).
--   5. Catálogo público solo de bibliotecas activas (R3) y regla de edición de obras (R18).
--
-- La app publicada hoy sigue funcionando igual: sus dos admins son admins de Mariano Moreno.
--
-- IMPORTANTE desde esta fase: para sumar un admin se inserta en `membresias`, no en `roles`:
--   insert into public.membresias (user_id, biblioteca_id, rol)
--   select u.id, b.id, 'admin' from auth.users u, public.bibliotecas b
--   where lower(u.email) = 'persona@ejemplo.com' and b.slug = 'mariano-moreno'
--   on conflict do nothing;

begin;

------------------------------------------------------------------------------------------
-- 1. Roles desde membresias
------------------------------------------------------------------------------------------

-- Admin de al menos una biblioteca activa. Lo usan políticas heredadas (roles,
-- correcciones_stock_006, obras) y el frontend actual a través de mi_rol().
create or replace function public.is_library_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.membresias m
    join public.bibliotecas b on b.id = m.biblioteca_id
    where m.user_id = auth.uid() and m.rol = 'admin' and b.activa
  );
$$;

-- Compatibilidad con el frontend actual (spec 003). El super admin sin membresía de admin
-- recibe 'visitante' en la app actual: su panel llega con el frontend nuevo (fase 3).
create or replace function public.mi_rol()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_library_admin() then 'admin'
    when exists (
      select 1 from public.membresias m
      join public.bibliotecas b on b.id = m.biblioteca_id
      where m.user_id = auth.uid() and m.rol = 'estudiante' and b.activa
    ) then 'estudiante'
    else 'visitante'
  end;
$$;

------------------------------------------------------------------------------------------
-- 2. biblioteca_id NOT NULL + unicidad (id, biblioteca_id) para las FKs compuestas
------------------------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'libros', 'usuarios', 'prestamos', 'servicios_impresion',
    'servicios_video', 'actividades_lectura', 'asistencia_lectura'
  ]
  loop
    -- Por si la app cargó algo entre la fase 1 y esta (no debería: hay default).
    execute format(
      'update public.%I set biblioteca_id = public.biblioteca_por_defecto() where biblioteca_id is null', t
    );
    execute format('alter table public.%I alter column biblioteca_id set not null', t);
  end loop;

  foreach t in array array['libros', 'usuarios', 'actividades_lectura'] loop
    if not exists (
      select 1 from pg_constraint
      where conrelid = format('public.%I', t)::regclass and conname = t || '_id_biblioteca_key'
    ) then
      execute format('alter table public.%I add constraint %I unique (id, biblioteca_id)', t, t || '_id_biblioteca_key');
    end if;
  end loop;
end;
$$;

------------------------------------------------------------------------------------------
-- 3. Claves foráneas compuestas (R6)
------------------------------------------------------------------------------------------
-- MATCH SIMPLE (por defecto): si usuario_id es NULL (impresión sin usuario cargado),
-- la FK no se controla, igual que hoy.

do $$
declare
  fk record;
begin
  for fk in
    select * from (values
      ('prestamos',           'prestamos_libro_misma_biblioteca',      'libro_id',     'libros',              'restrict'),
      ('prestamos',           'prestamos_usuario_misma_biblioteca',    'usuario_id',   'usuarios',            'restrict'),
      ('servicios_impresion', 'impresion_usuario_misma_biblioteca',    'usuario_id',   'usuarios',            'cascade'),
      ('servicios_video',     'video_usuario_misma_biblioteca',        'usuario_id',   'usuarios',            'cascade'),
      ('asistencia_lectura',  'asistencia_actividad_misma_biblioteca', 'actividad_id', 'actividades_lectura', 'cascade'),
      ('asistencia_lectura',  'asistencia_usuario_misma_biblioteca',   'usuario_id',   'usuarios',            'cascade')
    ) as v(tabla, nombre, columna, referida, al_borrar)
  loop
    if not exists (select 1 from pg_constraint where conname = fk.nombre) then
      execute format(
        'alter table public.%I add constraint %I foreign key (%I, biblioteca_id) references public.%I (id, biblioteca_id) on delete %s',
        fk.tabla, fk.nombre, fk.columna, fk.referida, fk.al_borrar
      );
    end if;
  end loop;
end;
$$;

------------------------------------------------------------------------------------------
-- 4. Políticas RLS por biblioteca (R5, R10)
------------------------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'libros', 'usuarios', 'prestamos', 'servicios_impresion',
    'servicios_video', 'actividades_lectura', 'asistencia_lectura'
  ]
  loop
    -- Políticas anteriores (spec 001 / migración de seguridad).
    execute format('drop policy if exists %I on public.%I', 'Library admin full access for ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Admin de la biblioteca', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.es_admin_de(biblioteca_id))
         with check (public.es_admin_de(biblioteca_id))',
      'Admin de la biblioteca', t
    );
  end loop;
end;
$$;

-- Catálogo público: solo de bibliotecas activas (R3).
drop policy if exists "Public read access for libros" on public.libros;
drop policy if exists "Catalogo publico de bibliotecas activas" on public.libros;
create policy "Catalogo publico de bibliotecas activas"
on public.libros for select
to anon, authenticated
using (exists (select 1 from public.bibliotecas b where b.id = biblioteca_id and b.activa));

------------------------------------------------------------------------------------------
-- 5. Obras: quién puede editar (R18)
------------------------------------------------------------------------------------------
-- Super admin: siempre. Admin: solo si todas las existencias de la obra están en
-- bibliotecas que administra (si otra biblioteca la usa, la ficha es compartida).

create or replace function public.puede_editar_obra(o uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_superadmin()
    or (
      public.is_library_admin()
      and not exists (
        select 1 from public.libros l
        where l.obra_id = o and not public.es_admin_de(l.biblioteca_id)
      )
    );
$$;

revoke all on function public.puede_editar_obra(uuid) from public;
grant execute on function public.puede_editar_obra(uuid) to authenticated;

drop policy if exists "Admins editan obras propias" on public.obras;
create policy "Admins editan obras propias"
on public.obras for update
to authenticated
using (public.puede_editar_obra(id))
with check (public.puede_editar_obra(id));

-- La política de creación ya no necesita el atajo de transición por `roles`.
drop policy if exists "Admins crean obras" on public.obras;
create policy "Admins crean obras"
on public.obras for insert
to authenticated
with check (public.is_library_admin() or public.es_superadmin());

------------------------------------------------------------------------------------------
-- 6. Estadísticas para el super admin (R14): solo cantidades, nunca filas personales
------------------------------------------------------------------------------------------

create or replace function public.estadisticas_bibliotecas()
returns table (
  biblioteca_id uuid, slug text, nombre text, activa boolean,
  libros bigint, usuarios bigint, prestamos_activos bigint, prestamos_vencidos bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select b.id, b.slug, b.nombre, b.activa,
    (select count(*) from public.libros l where l.biblioteca_id = b.id),
    (select count(*) from public.usuarios u where u.biblioteca_id = b.id),
    (select count(*) from public.prestamos p where p.biblioteca_id = b.id and coalesce(p.estado, 'activo') <> 'devuelto'),
    (select count(*) from public.prestamos p where p.biblioteca_id = b.id
       and coalesce(p.estado, 'activo') <> 'devuelto' and p.fecha_devolucion_esperada < current_date)
  from public.bibliotecas b
  where public.es_superadmin()
  order by b.nombre;
$$;

revoke all on function public.estadisticas_bibliotecas() from public;
grant execute on function public.estadisticas_bibliotecas() to authenticated;

commit;

------------------------------------------------------------------------------------------
-- VERIFICACIÓN
------------------------------------------------------------------------------------------
--
-- Políticas activas por tabla (cada tabla de datos debe tener "Admin de la biblioteca"):
--   select tablename, policyname from pg_policies where schemaname = 'public' order by 1, 2;
--
-- Columnas NOT NULL (las 7 tablas de datos deben decir NO; membresias.biblioteca_id es NULL a propósito para el super admin):
--   select table_name, is_nullable from information_schema.columns
--   where table_schema = 'public' and column_name = 'biblioteca_id' order by 1;
--
-- Claves compuestas (6 filas):
--   select conname from pg_constraint where conname like '%misma_biblioteca' order by 1;
--
-- Y entrar a la app con la cuenta admin: todo debe verse y funcionar como antes.
