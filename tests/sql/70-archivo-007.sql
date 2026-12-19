-- Spec 007 T4: el archivo 2026 se lee pero no se escribe; borrar una persona no borra su historia.
\set ON_ERROR_STOP 1

\echo '== Archivo: tablas renombradas =='
do $$
begin
  if to_regclass('public.servicios_impresion') is not null or to_regclass('public.archivo_2026_impresion') is null
     or to_regclass('public.archivo_2026_asistencia') is null then
    raise exception 'FALLA archivo: renombre';
  end if;
  if (select count(*) from archivo_2026_impresion) < 1 then raise exception 'FALLA archivo: se perdieron datos'; end if;
  raise notice 'OK archivo: renombradas con sus datos';
end $$;

\echo '== Archivo: admin A lee, no escribe =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare n int;
begin
  select count(*) into n from archivo_2026_impresion;
  if n < 1 then raise exception 'FALLA archivo: el admin no ve su archivo'; end if;
  begin
    update archivo_2026_impresion set cantidad_copias = 99;
    raise exception 'FALLA archivo: update permitido';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from archivo_2026_video;
    raise exception 'FALLA archivo: delete permitido';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into archivo_2026_lectura (nombre_actividad, fecha) values ('x', current_date);
    raise exception 'FALLA archivo: insert permitido';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK archivo: lectura sí, escritura no (%)', n;
end $$;
rollback;

\echo '== Archivo: admin B no ve el de A =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
begin
  if (select count(*) from archivo_2026_impresion) <> 0 then raise exception 'FALLA archivo: aislación'; end if;
  raise notice 'OK archivo: aislación entre bibliotecas';
end $$;
rollback;

\echo '== Archivo: el dueño (postgres) tampoco escribe por accidente =='
do $$
begin
  begin
    update archivo_2026_impresion set cantidad_copias = 99;
    raise exception 'FALLA archivo: trigger';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK archivo: trigger de solo lectura';
end $$;

\echo '== Archivo: sin FKs a usuarios =='
do $$
begin
  if exists (select 1 from pg_constraint where contype = 'f' and confrelid = 'public.usuarios'::regclass
             and conrelid::regclass::text like 'archivo_2026_%') then
    raise exception 'FALLA archivo: quedan FKs a usuarios';
  end if;
  raise notice 'OK archivo: borrar una persona no toca el archivo';
end $$;
