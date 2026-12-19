-- Spec 006 — Multi-biblioteca. FASE 3c: panel de super admin (R2, R9, R14).
--
-- Aplicar ANTES de publicar el frontend de la entrega 3c. Idempotente.
--
-- El ABM de `bibliotecas` y el borrado de `membresias` ya los permite la política
-- "Superadmin gestiona …" de la fase 1. Falta lo que necesita leer `auth.users`
-- (el cliente no puede): ver el email de cada miembro y asignar por email.

begin;

-- Miembros (admin/estudiante) de todas las bibliotecas, con su email. Solo super admin.
create or replace function public.miembros_de_bibliotecas()
returns table (membresia_id uuid, biblioteca_id uuid, email text, rol text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.biblioteca_id, u.email::text, m.rol, m.created_at
  from public.membresias m
  join auth.users u on u.id = m.user_id
  where public.es_superadmin() and m.biblioteca_id is not null
  order by u.email;
$$;

-- Asigna (o cambia) el rol de una persona en una biblioteca, por email.
-- La persona tiene que haber iniciado sesión al menos una vez (si no, no existe en auth.users).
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

  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No hay una cuenta con el email %. La persona tiene que iniciar sesión con Google una vez.', trim(p_email)
      using errcode = 'P0002';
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

revoke all on function public.miembros_de_bibliotecas() from public;
revoke all on function public.asignar_membresia(text, uuid, text) from public;
grant execute on function public.miembros_de_bibliotecas() to authenticated;
grant execute on function public.asignar_membresia(text, uuid, text) to authenticated;

commit;

-- Verificación (como super admin desde la app; en el SQL Editor devuelve 0 filas porque
-- auth.uid() es nulo, lo cual también prueba que sin sesión no se ve nada):
--   select count(*) from public.miembros_de_bibliotecas();
