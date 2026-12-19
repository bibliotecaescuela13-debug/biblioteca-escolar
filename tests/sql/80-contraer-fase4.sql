-- Spec 006 fase 4: sin andamios de transición; la app sigue funcionando sin ellos.
\set ON_ERROR_STOP 1

\echo '== Fase 4: objetos borrados =='
do $$
begin
  if exists (select 1 from pg_proc where proname in ('is_library_admin', 'mi_rol', 'biblioteca_por_defecto'))
     or to_regclass('public.roles') is not null
     or exists (select 1 from pg_attrdef d where pg_get_expr(d.adbin, d.adrelid) like '%biblioteca_por_defecto%') then
    raise exception 'FALLA fase4: quedan andamios';
  end if;
  raise notice 'OK fase4: sin roles, mi_rol, is_library_admin ni defaults';
end $$;

\echo '== Fase 4: el admin A sigue operando =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
begin
  if b is null then raise exception 'FALLA fase4: mis_membresias vacío'; end if;
  insert into usuarios (nombre, tipo, biblioteca_id) values ('Nueva', 'docente', b);
  begin
    insert into usuarios (nombre, tipo) values ('Sin biblioteca', 'docente');
    raise exception 'FALLA fase4: alta sin biblioteca_id aceptada';
  exception when not_null_violation or insufficient_privilege then null;  -- RLS o NOT NULL: rechazada
  end;
  if not public.es_admin_de_alguna() then raise exception 'FALLA fase4: es_admin_de_alguna'; end if;
  raise notice 'OK fase4: alta con biblioteca sí, sin biblioteca no';
end $$;
rollback;

\echo '== Fase 4: un visitante no crea obras =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"99999999-9999-9999-9999-999999999999"}';
do $$
begin
  begin
    insert into obras (titulo) values ('intrusa');
    raise exception 'FALLA fase4: visitante creó obra';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK fase4: obras protegidas';
end $$;
rollback;
