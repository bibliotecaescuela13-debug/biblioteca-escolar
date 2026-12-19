-- Spec 010 — Invitaciones pendientes.
--
-- Problema: asignar un rol (admin, estudiante o socio) exigía que la persona ya hubiera iniciado
-- sesión con Google, porque la membresía necesita su user_id de auth.users.
-- Solución: si el email todavía no tiene cuenta, se guarda una invitación; cuando esa persona
-- entra por primera vez, un trigger sobre auth.users le crea la membresía y borra la invitación.
--
-- Idempotente. Aplicar ANTES de publicar el frontend de la spec 010.

begin;

create table if not exists public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(trim(email)) and email like '%_@_%'),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete cascade,
  rol text not null check (rol in ('admin', 'estudiante', 'socio')),
  creada_por uuid default auth.uid(),
  creada_en timestamptz not null default now(),
  unique (email, biblioteca_id)
);

-- Sin acceso directo: se lee y se escribe solo con las funciones de abajo (los emails son datos personales).
alter table public.invitaciones enable row level security;
revoke all on public.invitaciones from anon, authenticated;

-- Guarda (o actualiza el rol de) una invitación. Uso interno de las funciones de asignación.
create or replace function public.guardar_invitacion(p_email text, p_biblioteca uuid, p_rol text)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  insert into public.invitaciones (email, biblioteca_id, rol)
  values (lower(trim(p_email)), p_biblioteca, p_rol)
  on conflict (email, biblioteca_id) do update set rol = excluded.rol, creada_en = now();
$$;
revoke all on function public.guardar_invitacion(text, uuid, text) from public, anon, authenticated;

-- Asignar rol: si no hay cuenta, invita (devuelve null en lugar de fallar).
create or replace function public.asignar_membresia(p_email text, p_biblioteca uuid, p_rol text default 'admin')
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_id uuid;
begin
  if not public.es_superadmin() then
    raise exception 'Solo el super admin puede asignar roles' using errcode = '42501';
  end if;
  if p_rol not in ('admin', 'estudiante') then
    raise exception 'Rol inválido: %', p_rol using errcode = '22023';
  end if;
  if not exists (select 1 from public.bibliotecas where id = p_biblioteca) then
    raise exception 'La biblioteca no existe' using errcode = '22023';
  end if;
  if coalesce(trim(p_email), '') !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'Email inválido: %', p_email using errcode = '22023';
  end if;

  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    perform public.guardar_invitacion(p_email, p_biblioteca, p_rol);
    return null;  -- invitación pendiente
  end if;

  select id into v_id from public.membresias where user_id = v_user and biblioteca_id = p_biblioteca;
  if v_id is null then
    insert into public.membresias (user_id, biblioteca_id, rol) values (v_user, p_biblioteca, p_rol)
    returning id into v_id;
  else
    update public.membresias set rol = p_rol where id = v_id;
  end if;
  return v_id;
end;
$$;

-- Alta de socio: si no hay cuenta, invita y devuelve 'invitado'.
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
  if coalesce(trim(p_email), '') !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'Email inválido: %', p_email using errcode = '22023';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    -- No pisa una invitación de admin/estudiante ya hecha por el super admin.
    if not exists (select 1 from public.invitaciones
                   where email = lower(trim(p_email)) and biblioteca_id = p_biblioteca and rol <> 'socio') then
      perform public.guardar_invitacion(p_email, p_biblioteca, 'socio');
    end if;
    return 'invitado';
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

-- Invitaciones visibles: el super admin ve todas; el admin, las de socio de su biblioteca.
create or replace function public.invitaciones_pendientes()
returns table (id uuid, email text, biblioteca_id uuid, rol text, creada_en timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select i.id, i.email, i.biblioteca_id, i.rol, i.creada_en
  from public.invitaciones i
  where public.es_superadmin() or (i.rol = 'socio' and public.es_admin_de(i.biblioteca_id))
  order by i.creada_en desc;
$$;

create or replace function public.cancelar_invitacion(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  delete from public.invitaciones i
  where i.id = p_id
    and (public.es_superadmin() or (i.rol = 'socio' and public.es_admin_de(i.biblioteca_id)));
  if not found then
    raise exception 'Invitación inexistente o sin permiso' using errcode = '42501';
  end if;
end;
$$;

-- Al crearse una cuenta, aplica sus invitaciones. Nunca bloquea el alta: ante un error, lo avisa y sigue.
create or replace function public.aplicar_invitaciones()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.membresias (user_id, biblioteca_id, rol)
    select new.id, i.biblioteca_id, i.rol
    from public.invitaciones i
    where i.email = lower(trim(new.email))
      and not exists (select 1 from public.membresias m
                      where m.user_id = new.id and m.biblioteca_id = i.biblioteca_id);
    delete from public.invitaciones where email = lower(trim(new.email));
  exception when others then
    raise warning 'aplicar_invitaciones(%): %', new.email, sqlerrm;
  end;
  return new;
end;
$$;
revoke all on function public.aplicar_invitaciones() from public, anon, authenticated;

drop trigger if exists aplicar_invitaciones on auth.users;
create trigger aplicar_invitaciones
  after insert on auth.users
  for each row execute function public.aplicar_invitaciones();

revoke all on function public.asignar_membresia(text, uuid, text) from public, anon;
revoke all on function public.asignar_socio(uuid, text) from public, anon;
revoke all on function public.invitaciones_pendientes() from public, anon;
revoke all on function public.cancelar_invitacion(uuid) from public, anon;
grant execute on function public.asignar_membresia(text, uuid, text) to authenticated;
grant execute on function public.asignar_socio(uuid, text) to authenticated;
grant execute on function public.invitaciones_pendientes() to authenticated;
grant execute on function public.cancelar_invitacion(uuid) to authenticated;

commit;

-- Verificación (SQL Editor): debe dar true, true, 0.
--   select to_regclass('public.invitaciones') is not null as tabla,
--          exists (select 1 from pg_trigger where tgname = 'aplicar_invitaciones') as trigger,
--          (select count(*) from public.invitaciones) as pendientes;
