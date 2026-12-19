-- Spec 006 — Multi-biblioteca. FASE 1: EXPANDIR.
--
-- Aplicar una vez en el SQL Editor de Supabase, DESPUÉS de supabase/migrations/20261201000400_roles_003.sql.
-- Idempotente: se puede volver a ejecutar sin efectos secundarios.
--
-- Qué hace (sin cambiar nada de lo que la app actual ve o puede hacer):
--   1. Crea `bibliotecas` y da de alta "Mariano Moreno".
--   2. Crea `membresias` (rol por persona y biblioteca) y copia `roles` → admins de Mariano Moreno.
--   3. Crea las funciones de autorización nuevas: es_superadmin(), es_admin_de(), mis_membresias().
--   4. Agrega `biblioteca_id` (nullable, con default = Mariano Moreno) a todas las tablas de datos
--      y rellena las filas existentes.
--   5. Crea `obras` (catálogo compartido), agrega `libros.obra_id`, rellena deduplicando por ISBN
--      y mantiene el vínculo para los libros nuevos con un trigger.
--
-- Qué NO hace (queda para la fase 2): cambiar políticas RLS, `not null`, FKs compuestas.
-- Las políticas actuales (is_library_admin) siguen siendo las que protegen los datos.
--
-- Diferencia con el diseño de la spec (§3.1 bis): `libros` NO se renombra todavía a `existencias`.
-- Con la tabla intacta, la app actual sigue escribiendo sin una vista intermedia; el renombre
-- se hace en la fase 2 o 4, cuando el frontend ya use las columnas nuevas.

begin;

------------------------------------------------------------------------------------------
-- 0. Sanear el stock heredado
------------------------------------------------------------------------------------------
-- El constraint libros_disponibilidad_valida (spec 001) se creó NOT VALID: las filas viejas
-- con disponible > total o < 0 siguen existiendo y CUALQUIER update sobre ellas falla
-- (incluido el relleno de biblioteca_id de esta migración). Se recalcula el stock desde
-- la fuente de verdad, los préstamos no devueltos:
--   total      = el mayor entre el total cargado y los préstamos activos
--   disponible = total - préstamos activos
-- Cada corrección queda registrada en correcciones_stock_006 (antes / después).

create table if not exists public.correcciones_stock_006 (
  libro_id uuid primary key,
  titulo text,
  total_antes integer,
  disponible_antes integer,
  prestamos_activos integer,
  total_despues integer,
  disponible_despues integer,
  corregido_en timestamptz not null default now()
);

alter table public.correcciones_stock_006 enable row level security;

drop policy if exists "Admin lee correcciones de stock" on public.correcciones_stock_006;
create policy "Admin lee correcciones de stock"
on public.correcciones_stock_006 for select
to authenticated
using (public.is_library_admin());

with calculo as (
  select
    l.id,
    l.titulo,
    l.cantidad_total,
    l.cantidad_disponible,
    count(p.id) filter (where coalesce(p.estado, 'activo') <> 'devuelto')::integer as activos
  from public.libros l
  left join public.prestamos p on p.libro_id = l.id
  group by l.id
),
esperado as (
  select *,
    greatest(coalesce(cantidad_total, 0), activos) as total_ok,
    greatest(coalesce(cantidad_total, 0), activos) - activos as disponible_ok
  from calculo
)
insert into public.correcciones_stock_006
  (libro_id, titulo, total_antes, disponible_antes, prestamos_activos, total_despues, disponible_despues)
select id, titulo, cantidad_total, cantidad_disponible, activos, total_ok, disponible_ok
from esperado
where cantidad_total is distinct from total_ok
   or cantidad_disponible is distinct from disponible_ok
on conflict (libro_id) do nothing;

-- El trigger de ajuste por total recalcularía el disponible con los valores viejos
-- (incorrectos): se apaga solo durante esta corrección.
alter table public.libros disable trigger trigger_ajustar_disponibilidad_por_total;

update public.libros l
set cantidad_total = c.total_despues,
    cantidad_disponible = c.disponible_despues,
    estado = case
      when l.estado in ('mantenimiento', 'perdido') then l.estado
      when c.disponible_despues > 0 then 'disponible'
      else 'prestado'
    end
from public.correcciones_stock_006 c
where c.libro_id = l.id
  and (l.cantidad_total is distinct from c.total_despues
       or l.cantidad_disponible is distinct from c.disponible_despues);

alter table public.libros enable trigger trigger_ajustar_disponibilidad_por_total;

-- Con los datos sanos, el constraint pasa a validar TODAS las filas (deuda de la spec 001).
alter table public.libros validate constraint libros_disponibilidad_valida;

------------------------------------------------------------------------------------------
-- 1. Bibliotecas
------------------------------------------------------------------------------------------

create table if not exists public.bibliotecas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  nombre text not null,
  escuela text,
  direccion text,
  localidad text,
  logo_url text,
  tema text not null default 'calido' check (tema in ('calido', 'bosque', 'oceano', 'uva')),
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.bibliotecas enable row level security;

insert into public.bibliotecas (slug, nombre, escuela, direccion, localidad)
values (
  'mariano-moreno',
  'Biblioteca Mariano Moreno',
  'Escuela N° 13 "Blanco Encalada"',
  'Eva Perón 651',
  'General Ramírez, Entre Ríos'
)
on conflict (slug) do nothing;

-- Biblioteca a la que se asignan las filas que la app actual inserta sin biblioteca_id.
-- Se elimina en la fase 4 (R7: después no se adivina la biblioteca).
create or replace function public.biblioteca_por_defecto()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.bibliotecas where slug = 'mariano-moreno';
$$;

------------------------------------------------------------------------------------------
-- 2. Membresías (rol por persona y biblioteca)
------------------------------------------------------------------------------------------

create table if not exists public.membresias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  biblioteca_id uuid references public.bibliotecas(id) on delete cascade,
  rol text not null check (rol in ('superadmin', 'admin', 'estudiante')),
  created_at timestamptz not null default now(),
  constraint membresias_superadmin_global check ((rol = 'superadmin') = (biblioteca_id is null))
);

create unique index if not exists membresias_unica
  on public.membresias (user_id, coalesce(biblioteca_id, '00000000-0000-0000-0000-000000000000'::uuid));

create index if not exists membresias_biblioteca on public.membresias (biblioteca_id);

alter table public.membresias enable row level security;

-- Copia los roles actuales (spec 003) a Mariano Moreno. `roles` NO se toca: la app actual la usa.
insert into public.membresias (user_id, biblioteca_id, rol)
select r.user_id, public.biblioteca_por_defecto(), r.rol
from public.roles r
on conflict do nothing;

------------------------------------------------------------------------------------------
-- 3. Funciones de autorización
------------------------------------------------------------------------------------------

create or replace function public.es_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.membresias
    where user_id = auth.uid() and rol = 'superadmin'
  );
$$;

-- Admin de la biblioteca b, y la biblioteca está activa (R3).
create or replace function public.es_admin_de(b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.membresias m
    join public.bibliotecas bi on bi.id = m.biblioteca_id
    where m.user_id = auth.uid()
      and m.biblioteca_id = b
      and m.rol = 'admin'
      and bi.activa
  );
$$;

-- Para el frontend (spec 006 §3.5): a qué bibliotecas pertenece la persona y con qué rol.
create or replace function public.mis_membresias()
returns table (biblioteca_id uuid, slug text, nombre text, rol text)
language sql
stable
security definer
set search_path = public
as $$
  select m.biblioteca_id, b.slug, b.nombre, m.rol
  from public.membresias m
  left join public.bibliotecas b on b.id = m.biblioteca_id
  where m.user_id = auth.uid()
    and (m.rol = 'superadmin' or b.activa)
  order by m.rol = 'superadmin' desc, b.nombre;
$$;

revoke all on function public.biblioteca_por_defecto() from public;
revoke all on function public.es_superadmin() from public;
revoke all on function public.es_admin_de(uuid) from public;
revoke all on function public.mis_membresias() from public;
grant execute on function public.biblioteca_por_defecto() to authenticated;
grant execute on function public.es_superadmin() to authenticated;
grant execute on function public.es_admin_de(uuid) to authenticated;
grant execute on function public.mis_membresias() to authenticated;

-- Políticas de las tablas nuevas.
drop policy if exists "Bibliotecas activas son publicas" on public.bibliotecas;
create policy "Bibliotecas activas son publicas"
on public.bibliotecas for select
to anon, authenticated
using (activa);

drop policy if exists "Superadmin gestiona bibliotecas" on public.bibliotecas;
create policy "Superadmin gestiona bibliotecas"
on public.bibliotecas for all
to authenticated
using (public.es_superadmin())
with check (public.es_superadmin());

drop policy if exists "Cada persona ve sus membresias" on public.membresias;
create policy "Cada persona ve sus membresias"
on public.membresias for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Superadmin gestiona membresias" on public.membresias;
create policy "Superadmin gestiona membresias"
on public.membresias for all
to authenticated
using (public.es_superadmin())
with check (public.es_superadmin());

------------------------------------------------------------------------------------------
-- 4. biblioteca_id en las tablas de datos (nullable + default; NOT NULL en la fase 2)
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
    execute format(
      'alter table public.%I add column if not exists biblioteca_id uuid references public.bibliotecas(id) on delete restrict',
      t
    );
    execute format(
      'alter table public.%I alter column biblioteca_id set default public.biblioteca_por_defecto()',
      t
    );
    execute format(
      'update public.%I set biblioteca_id = public.biblioteca_por_defecto() where biblioteca_id is null',
      t
    );
    execute format(
      'create index if not exists %I on public.%I (biblioteca_id)',
      'idx_' || t || '_biblioteca', t
    );
  end loop;
end;
$$;

------------------------------------------------------------------------------------------
-- 5. Catálogo compartido: obras
------------------------------------------------------------------------------------------

-- ISBN sin guiones ni espacios, en mayúsculas (la X final del ISBN-10). NULL si queda vacío.
create or replace function public.normalizar_isbn(valor text)
returns text
language sql
immutable
as $$
  select nullif(upper(regexp_replace(coalesce(valor, ''), '[^0-9Xx]', '', 'g')), '');
$$;

create table if not exists public.obras (
  id uuid primary key default gen_random_uuid(),
  isbn text unique check (isbn is null or isbn = public.normalizar_isbn(isbn)),
  titulo text not null,
  autor text,
  editorial text,
  anio_publicacion integer,
  categoria text,
  portada_url text,
  descripcion text,
  creada_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_obras_titulo on public.obras (titulo);

alter table public.obras enable row level security;

-- El catálogo bibliográfico es público (como libros). Crear: cualquier admin; editar: solo
-- el superadmin (la regla completa de R18 llega en la fase 2).
drop policy if exists "Obras son publicas" on public.obras;
create policy "Obras son publicas"
on public.obras for select
to anon, authenticated
using (true);

-- R18: cualquier admin puede crear una obra (lo usa el trigger al catalogar).
drop policy if exists "Admins crean obras" on public.obras;
create policy "Admins crean obras"
on public.obras for insert
to authenticated
with check (
  exists (select 1 from public.membresias where user_id = auth.uid() and rol in ('admin', 'superadmin'))
  or public.is_library_admin()  -- transición: admins dados de alta solo en `roles` (se quita en la fase 4)
);

drop policy if exists "Superadmin gestiona obras" on public.obras;
create policy "Superadmin gestiona obras"
on public.obras for all
to authenticated
using (public.es_superadmin())
with check (public.es_superadmin());

alter table public.libros
  add column if not exists obra_id uuid references public.obras(id) on delete restrict;

create index if not exists idx_libros_obra on public.libros (obra_id);

-- Busca la obra por ISBN normalizado; si no existe (o el libro no tiene ISBN) la crea
-- con los datos del libro. Libros sin ISBN no se deduplican: el título solo no alcanza
-- para saber si dos libros son la misma edición.
-- SECURITY INVOKER a propósito: corre con los permisos de quien cataloga, y la política
-- "Admins crean obras" lo autoriza explícitamente. No depende de que el dueño de la
-- función saltee el RLS.
create or replace function public.obra_para_libro(l public.libros)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_isbn text := public.normalizar_isbn(l.isbn);
  v_obra uuid;
begin
  if v_isbn is not null then
    select id into v_obra from public.obras where isbn = v_isbn;
    if found then
      return v_obra;
    end if;
  end if;

  insert into public.obras (isbn, titulo, autor, editorial, anio_publicacion, categoria, portada_url, descripcion, creada_por)
  values (v_isbn, l.titulo, l.autor, l.editorial, l.anio_publicacion, l.categoria, l.portada_url, l.descripcion, auth.uid())
  on conflict (isbn) do nothing
  returning id into v_obra;

  -- Otra transacción creó la misma obra entre el select y el insert.
  if v_obra is null then
    select id into v_obra from public.obras where isbn = v_isbn;
  end if;

  return v_obra;
end;
$$;

revoke all on function public.obra_para_libro(public.libros) from public;
grant execute on function public.obra_para_libro(public.libros) to authenticated;

-- Relleno de los libros existentes.
update public.libros l
set obra_id = public.obra_para_libro(l)
where l.obra_id is null;

-- Libros nuevos (o editados sin obra) quedan vinculados automáticamente.
-- BEFORE: el obra_id se asigna en la misma fila, sin un segundo UPDATE.
create or replace function public.vincular_obra()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.obra_id is null then
    new.obra_id := public.obra_para_libro(new);
  end if;
  return new;
end;
$$;

drop trigger if exists trigger_vincular_obra on public.libros;
create trigger trigger_vincular_obra
before insert or update on public.libros
for each row execute function public.vincular_obra();

commit;

------------------------------------------------------------------------------------------
-- VERIFICACIÓN (correr después; todas las filas deben dar 0, salvo las indicadas)
------------------------------------------------------------------------------------------
--
-- select 'libros' tabla, count(*) filter (where biblioteca_id is null) sin_biblioteca from libros
-- union all select 'usuarios', count(*) filter (where biblioteca_id is null) from usuarios
-- union all select 'prestamos', count(*) filter (where biblioteca_id is null) from prestamos
-- union all select 'servicios_impresion', count(*) filter (where biblioteca_id is null) from servicios_impresion
-- union all select 'servicios_video', count(*) filter (where biblioteca_id is null) from servicios_video
-- union all select 'actividades_lectura', count(*) filter (where biblioteca_id is null) from actividades_lectura
-- union all select 'asistencia_lectura', count(*) filter (where biblioteca_id is null) from asistencia_lectura
-- union all select 'libros sin obra', count(*) filter (where obra_id is null) from libros;
--
-- select (select count(*) from libros) libros, (select count(*) from obras) obras;  -- obras <= libros
-- select rol, count(*) from membresias group by rol;                                 -- admin = filas de roles
--
-- Libros con el mismo ISBN pero títulos distintos (la obra tomó el título de uno de ellos; revisar):
-- select o.isbn, o.titulo obra, array_agg(distinct l.titulo) titulos_en_libros
-- from obras o join libros l on l.obra_id = o.id
-- group by o.id having count(distinct l.titulo) > 1;
--
-- Para nombrar super admin (después de verificar):
--   insert into public.membresias (user_id, biblioteca_id, rol)
--   select id, null, 'superadmin' from auth.users where lower(email) = 'tu.email@ejemplo.com'
--   on conflict do nothing;
