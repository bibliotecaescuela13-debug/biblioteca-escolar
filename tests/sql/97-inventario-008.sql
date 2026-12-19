-- Spec 008 fase C: lotes, recuento de inventario y faltantes (R16, R19, CA8).
\set ON_ERROR_STOP 1

\echo '== 008 C: lotes y recuento (admin A) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  lote uuid;
  l uuid;
  inv int[];
  rc uuid;
  falt int[];
  prestado uuid;
  u uuid := (select id from usuarios where biblioteca_id = b limit 1);
begin
  insert into lotes (biblioteca_id, donante, fecha) values (b, 'Familia Gómez', current_date) returning id into lote;
  insert into libros (titulo, autor, biblioteca_id) values ('Recuento: libro de prueba', 'Autora', b) returning id into l;
  select array_agg(n order by n) into inv from agregar_ejemplares(l, 5, p_lote => lote) as n;
  if (select count(*) from ejemplares where lote_id = lote and procedencia = 'donacion' and procedencia_detalle = 'Familia Gómez') <> 5 then
    raise exception 'FALLA R16: ejemplares del lote';
  end if;

  -- Uno prestado, uno de baja: ninguno de los dos es faltante.
  select id into prestado from ejemplares where inventario = inv[1] and biblioteca_id = b;
  insert into prestamos (libro_id, ejemplar_id, usuario_id, usuario_nombre, libro_titulo, fecha_prestamo, fecha_devolucion_esperada, estado, biblioteca_id)
  values (l, prestado, u, 'x', 'x', current_date, current_date + 7, 'activo', b);
  update ejemplares set baja_motivo = 'deterioro', baja_fecha = current_date where inventario = inv[2] and biblioteca_id = b;

  insert into recuentos (biblioteca_id, nota) values (b, 'Fin de año') returning id into rc;
  begin
    insert into recuentos (biblioteca_id) values (b);
    raise exception 'FALLA: dos recuentos abiertos';
  exception when unique_violation then null;
  end;

  -- Se escanea todo lo de la biblioteca salvo los ejemplares 3, 4 y 5 del lote.
  insert into recuento_items (recuento_id, ejemplar_id, biblioteca_id)
  select rc, e.id, b from ejemplares e where e.biblioteca_id = b and not (e.inventario = any (inv[3:5]));
  select array_agg(f.inventario order by f.inventario) into falt
  from faltantes_recuento(rc) f;
  if falt is distinct from inv[3:5] then raise exception 'FALLA CA8: faltantes % (esperado %)', falt, inv[3:5]; end if;

  update recuentos set cerrado_en = now() where id = rc;
  begin
    insert into recuento_items (recuento_id, ejemplar_id, biblioteca_id)
    select rc, id, b from ejemplares where inventario = inv[3] and biblioteca_id = b;
    raise exception 'FALLA: escaneo en recuento cerrado';
  exception when check_violation then null;
  end;
  begin
    update recuentos set cerrado_en = null where id = rc;
    raise exception 'FALLA: reabrió recuento';
  exception when check_violation then null;
  end;
  raise notice 'OK 008 C: lote, recuento, faltantes %', falt;
end $$;
commit;

\echo '== 008 C: aislación (admin B) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare
  a uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  rc uuid := (select id from recuentos where biblioteca_id = a limit 1);
begin
  if rc is not null then raise exception 'FALLA: B ve recuentos de A'; end if;
  if exists (select 1 from lotes) then raise exception 'FALLA: B ve lotes de A'; end if;
  if exists (select 1 from faltantes_recuento((select id from recuentos limit 1))) then raise exception 'FALLA: B ve faltantes de A'; end if;
  begin
    insert into lotes (biblioteca_id, donante) values (a, 'x');
    raise exception 'FALLA: B crea lote en A';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK aislación C';
end $$;
commit;
