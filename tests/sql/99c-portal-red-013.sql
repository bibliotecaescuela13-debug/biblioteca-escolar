-- Spec 013: textos de la red públicos; solo el super admin los cambia.
\set ON_ERROR_STOP 1
begin;
set local role anon;
set local request.jwt.claims = '{}';
do $$
declare n int;
begin
  select count(*) into n from public.red;
  if n <> 1 then raise exception 'FALLA: anon ve % filas de red', n; end if;
  update public.red set nombre = 'Hackeada';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA: anon modificó la red'; end if;
exception when insufficient_privilege then null;
end $$;
rollback;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare n int;
begin
  update public.red set nombre = 'Admin común';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA: un admin común modificó la red'; end if;
end $$;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333"}';
do $$
declare n int;
begin
  update public.red set nombre = 'Red de Bibliotecas Escolares de Entre Ríos', actualizado_en = now();
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA: el super admin no pudo editar la red'; end if;
  begin
    insert into public.red (id) values (false);
    raise exception 'FALLA: segunda fila de red';
  exception when insufficient_privilege or check_violation then null;
  end;
  update public.bibliotecas set departamento = 'Nogoyá' where slug = 'escuela-prueba';
  raise notice 'OK 013 red y departamento';
end $$;
rollback;
