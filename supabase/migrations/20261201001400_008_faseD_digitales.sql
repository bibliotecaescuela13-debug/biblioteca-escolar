-- Spec 008 fase D: recursos digitales solo para socios, rol `socio` y reporte de emails (R21–R28).
-- Idempotente. Aplicar en el SQL Editor de Supabase.
--
-- La URL de un recurso NUNCA se lee con select (ni un socio, ni el admin): solo la entregan
-- abrir_recurso() (socios, cuenta una apertura) y url_recurso() (admin, para editar o probar).
-- Protección en dos capas: RLS por fila + privilegios por columna (url fuera de los grants de lectura).

begin;

------------------------------------------------------------------------------------------
-- 1. Rol socio con alta y baja (R24b): la baja no borra la fila, para reportar "quitar acceso"
------------------------------------------------------------------------------------------

alter table public.membresias add column if not exists alta_en timestamptz;
alter table public.membresias add column if not exists baja_en timestamptz;
update public.membresias set alta_en = created_at where alta_en is null;
alter table public.membresias alter column alta_en set default now();
alter table public.membresias alter column alta_en set not null;

alter table public.membresias drop constraint if exists membresias_rol_check;
alter table public.membresias add constraint membresias_rol_check
  check (rol in ('superadmin', 'admin', 'estudiante', 'socio'));
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'membresias_baja_solo_socios') then
    alter table public.membresias add constraint membresias_baja_solo_socios
      check (baja_en is null or rol = 'socio');
  end if;
end;
$$;

-- Una baja deja de contar: mis_membresias() ya no la devuelve.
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
    and m.baja_en is null
    and (m.rol = 'superadmin' or b.activa)
  order by m.rol = 'superadmin' desc, b.nombre;
$$;

-- ¿Quien llama puede abrir los recursos digitales de la biblioteca b? (socio, estudiante o admin activos)
create or replace function public.es_socio_de(b uuid)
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
      and m.rol in ('socio', 'estudiante', 'admin')
      and m.baja_en is null
      and bi.activa
  );
$$;
revoke all on function public.es_socio_de(uuid) from public;
grant execute on function public.es_socio_de(uuid) to authenticated;

-- Alta (o reactivación) de un socio por email. Solo el admin de esa biblioteca.
-- Devuelve: 'alta', 'reactivado', 'ya_socio' o 'ya_miembro' (admin/estudiante ya tienen acceso).
create or replace function public.asignar_socio(p_biblioteca uuid, p_email text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_user uuid;
  m record;
begin
  if not public.es_admin_de(p_biblioteca) then
    raise exception 'Solo el admin de la biblioteca puede dar de alta socios' using errcode = '42501';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No hay una cuenta con el email %. La persona tiene que iniciar sesión con Google una vez.', trim(p_email)
      using errcode = 'P0002';
  end if;

  select * into m from public.membresias where user_id = v_user and biblioteca_id = p_biblioteca;
  if not found then
    insert into public.membresias (user_id, biblioteca_id, rol) values (v_user, p_biblioteca, 'socio');
    return 'alta';
  elsif m.rol <> 'socio' then
    return 'ya_miembro';
  elsif m.baja_en is not null then
    update public.membresias set baja_en = null, alta_en = now() where id = m.id;
    return 'reactivado';
  end if;
  return 'ya_socio';
end;
$$;

-- Baja de un socio: la fila queda con baja_en (para el reporte de "quitar acceso").
create or replace function public.quitar_socio(p_biblioteca uuid, p_email text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.es_admin_de(p_biblioteca) then
    raise exception 'Solo el admin de la biblioteca puede dar de baja socios' using errcode = '42501';
  end if;
  update public.membresias m
  set baja_en = now()
  from auth.users u
  where u.id = m.user_id
    and lower(u.email) = lower(trim(p_email))
    and m.biblioteca_id = p_biblioteca
    and m.rol = 'socio'
    and m.baja_en is null;
  if not found then
    raise exception 'No hay un socio activo con el email %', trim(p_email) using errcode = 'P0002';
  end if;
end;
$$;

-- Emails de quienes tienen acceso digital (R24c). Sin p_desde: los activos.
-- Con p_desde: altas y bajas desde esa fecha (las altas de admin/estudiante cuentan como altas).
-- Lee auth.users, que el cliente no puede leer; solo el admin de esa biblioteca.
create or replace function public.emails_socios(p_biblioteca uuid, p_desde date default null)
returns table (email text, rol text, alta_en timestamptz, baja_en timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.es_admin_de(p_biblioteca) then
    raise exception 'Solo el admin de la biblioteca puede ver los emails de sus socios' using errcode = '42501';
  end if;
  return query
  select u.email::text, m.rol, m.alta_en, m.baja_en
  from public.membresias m
  join auth.users u on u.id = m.user_id
  where m.biblioteca_id = p_biblioteca
    and m.rol in ('socio', 'estudiante', 'admin')
    and (
      (p_desde is null and m.baja_en is null)
      or (p_desde is not null and (m.baja_en >= p_desde or (m.baja_en is null and m.alta_en >= p_desde)))
    )
  order by lower(u.email);
end;
$$;

revoke all on function public.asignar_socio(uuid, text) from public;
revoke all on function public.quitar_socio(uuid, text) from public;
revoke all on function public.emails_socios(uuid, date) from public;
grant execute on function public.asignar_socio(uuid, text) to authenticated;
grant execute on function public.quitar_socio(uuid, text) to authenticated;
grant execute on function public.emails_socios(uuid, date) to authenticated;

------------------------------------------------------------------------------------------
-- 2. Recursos digitales (R21–R27)
------------------------------------------------------------------------------------------

create table if not exists public.recursos_digitales (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas (id) on delete restrict,
  obra_id uuid not null references public.obras (id) on delete restrict,
  url text not null check (url ~ '^https://[^\s]+$'),
  formato text not null check (formato in ('libro_digital', 'audiolibro', 'pelicula', 'video', 'musica', 'podcast', 'sitio', 'juego')),
  descripcion text,
  fuente text,
  licencia text,
  estado_enlace text not null default 'sin_revisar' check (estado_enlace in ('ok', 'roto', 'sin_revisar')),
  revisado_en date,
  aperturas integer not null default 0 check (aperturas >= 0),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists recursos_digitales_biblioteca on public.recursos_digitales (biblioteca_id);
create index if not exists recursos_digitales_obra on public.recursos_digitales (obra_id);

alter table public.recursos_digitales enable row level security;

-- Dos políticas: anon no puede ejecutar es_admin_de() (solo authenticated).
drop policy if exists "Recursos activos visibles sin URL" on public.recursos_digitales;
create policy "Recursos activos visibles sin URL" on public.recursos_digitales
for select to anon
using (activo);
drop policy if exists "Recursos visibles con sesion" on public.recursos_digitales;
create policy "Recursos visibles con sesion" on public.recursos_digitales
for select to authenticated
using (activo or public.es_admin_de(biblioteca_id));

drop policy if exists "Admin carga recursos" on public.recursos_digitales;
create policy "Admin carga recursos" on public.recursos_digitales
for insert to authenticated with check (public.es_admin_de(biblioteca_id));

drop policy if exists "Admin edita recursos" on public.recursos_digitales;
create policy "Admin edita recursos" on public.recursos_digitales
for update to authenticated using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id));
-- Sin política de delete: un recurso se desactiva (activo = false).

-- Privilegios por columna: nadie lee `url` con select. El visitante ve solo la ficha;
-- la cuenta con sesión ve además estado y aperturas (el RLS limita las filas).
revoke all on public.recursos_digitales from anon, authenticated;
grant select (id, biblioteca_id, obra_id, formato, descripcion, fuente, licencia, activo)
  on public.recursos_digitales to anon;
grant select (id, biblioteca_id, obra_id, formato, descripcion, fuente, licencia, activo, estado_enlace, revisado_en, aperturas, created_at)
  on public.recursos_digitales to authenticated;
grant insert (biblioteca_id, obra_id, url, formato, descripcion, fuente, licencia)
  on public.recursos_digitales to authenticated;
grant update (url, formato, descripcion, fuente, licencia, estado_enlace, revisado_en, activo)
  on public.recursos_digitales to authenticated;

-- Abrir un recurso (R25): socio, estudiante o admin activo. Suma una apertura anónima (R27).
create or replace function public.abrir_recurso(p_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare r record;
begin
  select id, biblioteca_id, url, activo into r from public.recursos_digitales where id = p_id;
  if not found or not r.activo then
    raise exception 'Recurso inexistente' using errcode = 'P0002';
  end if;
  if auth.uid() is null or not public.es_socio_de(r.biblioteca_id) then
    raise exception 'Contenido para socios: iniciá sesión con una cuenta de socio' using errcode = '42501';
  end if;
  update public.recursos_digitales set aperturas = aperturas + 1 where id = p_id;
  return r.url;
end;
$$;

-- URL para el admin (editar o probar el enlace). No cuenta aperturas.
create or replace function public.url_recurso(p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare r record;
begin
  select biblioteca_id, url into r from public.recursos_digitales where id = p_id;
  if not found or not public.es_admin_de(r.biblioteca_id) then
    raise exception 'Solo el admin de la biblioteca ve la URL' using errcode = '42501';
  end if;
  return r.url;
end;
$$;

revoke all on function public.abrir_recurso(uuid) from public;
revoke all on function public.url_recurso(uuid) from public;
grant execute on function public.abrir_recurso(uuid) to authenticated;
grant execute on function public.url_recurso(uuid) to authenticated;

commit;

-- Verificación (correr aparte; desde el SQL Editor, sin sesión):
-- select (select count(*) from recursos_digitales) as recursos,
--        (select count(*) from membresias where rol = 'socio') as socios,
--        has_column_privilege('anon', 'public.recursos_digitales', 'url', 'select') as anon_lee_url,
--        has_column_privilege('authenticated', 'public.recursos_digitales', 'url', 'select') as auth_lee_url;
-- Esperado: 0, 0, false, false.
