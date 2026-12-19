-- Corrección 008 C: alta de ejemplares sin lote ni detalle (como el catalogador rápido).
\set ON_ERROR_STOP 1
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare v_libro uuid; n int;
begin
  select id into v_libro from libros where biblioteca_id = (select biblioteca_id from membresias where user_id = '11111111-1111-1111-1111-111111111111' and rol = 'admin' limit 1) limit 1;
  select count(*) into n from public.agregar_ejemplares(v_libro, 2, 'compra', null);
  if n <> 2 then raise exception 'FALLA: creó % ejemplares', n; end if;
  select count(*) into n from public.agregar_ejemplares(v_libro, 1);
  if n <> 1 then raise exception 'FALLA: sin parámetros opcionales'; end if;
  raise notice 'OK 008 agregar_ejemplares sin lote ni detalle';
end $$;
rollback;
