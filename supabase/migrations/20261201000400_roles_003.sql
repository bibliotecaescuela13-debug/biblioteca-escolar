-- Spec 003 — Roles en base de datos.
-- Aplicar una vez en el SQL Editor de Supabase, DESPUÉS de supabase/migrations/20261201000300_seguridad_prestamos.sql.
-- Idempotente: se puede volver a ejecutar sin efectos secundarios.
-- Todo en una transacción: si la semilla no encuentra al admin, no se cambia is_library_admin()
-- y nadie queda sin acceso.

begin;

create table if not exists public.roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rol text not null check (rol in ('admin', 'estudiante')),
  created_at timestamptz not null default now()
);

alter table public.roles enable row level security;

-- Semilla: el admin actual (antes hardcodeado por email). Debe haber iniciado sesión al menos una vez.
insert into public.roles (user_id, rol)
select id, 'admin'
from auth.users
where lower(email) = 'bibliotecamarianomoreno9@gmail.com'
on conflict (user_id) do update set rol = 'admin';

do $$
begin
  if not exists (select 1 from public.roles where rol = 'admin') then
    raise exception 'No hay ningún admin en public.roles: el admin debe iniciar sesión una vez antes de aplicar esta migración.';
  end if;
end;
$$;

create or replace function public.is_library_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.roles
    where user_id = auth.uid() and rol = 'admin'
  );
$$;

create or replace function public.mi_rol()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select rol from public.roles where user_id = auth.uid()),
    'visitante'
  );
$$;

revoke all on function public.is_library_admin() from public;
grant execute on function public.is_library_admin() to authenticated;
revoke all on function public.mi_rol() from public;
grant execute on function public.mi_rol() to authenticated;

-- Solo un admin lee o modifica la tabla de roles. Cada usuario conoce su rol vía mi_rol().
drop policy if exists "Library admin full access for roles" on public.roles;
create policy "Library admin full access for roles"
on public.roles for all
to authenticated
using (public.is_library_admin())
with check (public.is_library_admin());

commit;

-- Para agregar otro admin (después de que inicie sesión una vez):
--   insert into public.roles (user_id, rol)
--   select id, 'admin' from auth.users where lower(email) = 'otra.persona@ejemplo.com'
--   on conflict (user_id) do update set rol = 'admin';
