-- Spec 010: invitaciones pendientes.
\set ON_ERROR_STOP 1

\echo '== Super admin invita y el alta de la cuenta aplica el rol =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333"}';
do $$
declare v uuid; n int;
begin
  v := public.asignar_membresia(' Futura@Ejemplo.com ', 'bbbbbbbb-0000-0000-0000-00000000000b', 'estudiante');
  if v is not null then raise exception 'FALLA: devolvió membresía para un email sin cuenta'; end if;
  -- Reinvitar cambia el rol, no duplica.
  perform public.asignar_membresia('futura@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
  select count(*) into n from public.invitaciones_pendientes() where email = 'futura@ejemplo.com';
  if n <> 1 then raise exception 'FALLA: % invitaciones (esperaba 1)', n; end if;
  if (select rol from public.invitaciones_pendientes() where email = 'futura@ejemplo.com') <> 'admin' then
    raise exception 'FALLA: no actualizó el rol de la invitación';
  end if;
  begin
    perform public.asignar_membresia('no-es-email', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
    raise exception 'FALLA: aceptó un email inválido';
  exception when invalid_parameter_value then null;
  end;
  -- Sin acceso directo a la tabla.
  begin
    perform 1 from public.invitaciones;
    raise exception 'FALLA: authenticated lee invitaciones directo';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
-- La persona entra por primera vez con Google (mayúsculas distintas).
insert into auth.users (id, email) values ('d6666666-0010-0000-0000-000000000006', 'FUTURA@ejemplo.com');
do $$
begin
  if (select rol from membresias where user_id = 'd6666666-0010-0000-0000-000000000006'
        and biblioteca_id = 'bbbbbbbb-0000-0000-0000-00000000000b') is distinct from 'admin' then
    raise exception 'FALLA: el alta no aplicó la invitación';
  end if;
  if exists (select 1 from invitaciones where email = 'futura@ejemplo.com') then
    raise exception 'FALLA: la invitación aplicada no se borró';
  end if;
  raise notice 'OK 010 invitación aplicada al alta';
end $$;
rollback;

\echo '== Admin invita socios; no ve ni cancela invitaciones ajenas =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333"}';
select public.asignar_membresia('docente@ejemplo.com', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare r text; n int; v_id uuid;
begin
  r := public.asignar_socio('bbbbbbbb-0000-0000-0000-00000000000b', 'lector@ejemplo.com');
  if r <> 'invitado' then raise exception 'FALLA: asignar_socio devolvió %', r; end if;
  -- No degrada una invitación de admin a socio.
  r := public.asignar_socio('bbbbbbbb-0000-0000-0000-00000000000b', 'docente@ejemplo.com');
  select count(*) into n from public.invitaciones_pendientes();
  if n <> 1 then raise exception 'FALLA: el admin ve % invitaciones (esperaba solo la de socio)', n; end if;
  select id into v_id from public.invitaciones_pendientes();
  perform public.cancelar_invitacion(v_id);
  select count(*) into n from public.invitaciones_pendientes();
  if n <> 0 then raise exception 'FALLA: no canceló'; end if;
end $$;
reset role;
do $$
begin
  if (select rol from invitaciones where email = 'docente@ejemplo.com') <> 'admin' then
    raise exception 'FALLA: la invitación de admin cambió';
  end if;
end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
begin
  -- Admin de otra biblioteca: no puede invitar socios en B.
  begin
    perform public.asignar_socio('bbbbbbbb-0000-0000-0000-00000000000b', 'x@ejemplo.com');
    raise exception 'FALLA: admin ajeno invitó';
  exception when insufficient_privilege then null;
  end;
  if exists (select 1 from public.invitaciones_pendientes()) then raise exception 'FALLA: admin ajeno ve invitaciones'; end if;
  raise notice 'OK 010 permisos de invitaciones';
end $$;
rollback;

\echo '== Anon no ejecuta =='
begin;
set local role anon;
set local request.jwt.claims = '{}';
do $$
begin
  perform public.invitaciones_pendientes();
  raise exception 'FALLA: anon ejecutó invitaciones_pendientes';
exception when insufficient_privilege then raise notice 'OK 010 anon';
end $$;
rollback;
