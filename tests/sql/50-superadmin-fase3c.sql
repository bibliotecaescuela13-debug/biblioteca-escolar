-- Spec 006 fase 3c: funciones del panel de super admin.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'Nueva@Ejemplo.com') on conflict do nothing;

\echo '== Super admin =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333"}';
do $$
declare n int;
begin
  select count(*) into n from public.miembros_de_bibliotecas();
  if n = 0 then raise exception 'FALLA: el super admin no ve miembros'; end if;
  if exists (select 1 from public.miembros_de_bibliotecas() where rol = 'superadmin') then
    raise exception 'FALLA: se listan super admins';
  end if;

  -- Asignar por email (sin distinguir mayúsculas) y re-asignar cambia el rol, no duplica.
  perform public.asignar_membresia(' nueva@ejemplo.com ', 'bbbbbbbb-0000-0000-0000-00000000000b', 'estudiante');
  perform public.asignar_membresia('nueva@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
  select count(*) into n from membresias where user_id = '44444444-4444-4444-4444-444444444444';
  if n <> 1 then raise exception 'FALLA: % membresías (esperaba 1)', n; end if;
  if (select rol from membresias where user_id = '44444444-4444-4444-4444-444444444444') <> 'admin' then
    raise exception 'FALLA: no cambió el rol';
  end if;

  begin
    perform public.asignar_membresia('nadie@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
    raise exception 'FALLA: asignó a un email inexistente';
  exception when no_data_found then null;
  end;
  begin
    perform public.asignar_membresia('nueva@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'superadmin');
    raise exception 'FALLA: asignó superadmin por la función';
  exception when invalid_parameter_value then null;
  end;

  -- ABM de bibliotecas y quitar membresías por las políticas de la fase 1.
  insert into bibliotecas (slug, nombre, tema, activa) values ('nueva-escuela', 'Nueva', 'uva', false);
  update bibliotecas set activa = true where slug = 'nueva-escuela';
  delete from membresias where user_id = '44444444-4444-4444-4444-444444444444';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA: no pudo quitar la membresía'; end if;
  raise notice 'OK super admin 3c';
end $$;
rollback;

\echo '== Admin común =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare n int;
begin
  select count(*) into n from public.miembros_de_bibliotecas();
  if n <> 0 then raise exception 'FALLA: un admin ve % miembros', n; end if;
  begin
    perform public.asignar_membresia('nueva@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
    raise exception 'FALLA: un admin asignó roles';
  exception when insufficient_privilege then null;
  end;
  insert into bibliotecas (slug, nombre) values ('colada', 'Colada');
  raise exception 'FALLA: un admin creó una biblioteca';
exception when insufficient_privilege then
  raise notice 'OK admin no gestiona 3c';
end $$;
rollback;
