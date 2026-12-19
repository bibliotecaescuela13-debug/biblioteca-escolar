-- Spec 008 fase A: ejemplares, inventario generado, stock desde los hechos, préstamo por ejemplar.
\set ON_ERROR_STOP 1

\echo '== 008: migración de datos (CA1) =='
do $$
begin
  if exists (select 1 from libros l where l.cantidad_total <> (select count(*) from ejemplares e where e.libro_id = l.id and e.baja_fecha is null)) then
    raise exception 'FALLA CA1: total distinto de ejemplares';
  end if;
  if exists (select 1 from libros l where l.cantidad_disponible <> l.cantidad_total
             - (select count(*) from prestamos p where p.libro_id = l.id and p.estado <> 'devuelto')) then
    raise exception 'FALLA CA1: disponible distinto de total - prestados';
  end if;
  if exists (select 1 from prestamos where estado <> 'devuelto' and ejemplar_id is null) then
    raise exception 'FALLA CA1: préstamo abierto sin ejemplar';
  end if;
  if (select count(distinct inventario) from ejemplares where biblioteca_id = (select id from bibliotecas where slug = 'mariano-moreno'))
     <> (select max(inventario) from ejemplares where biblioteca_id = (select id from bibliotecas where slug = 'mariano-moreno')) then
    raise exception 'FALLA R1: inventario con huecos';
  end if;
  if (select count(*) from areas_catalogo where biblioteca_id = (select id from bibliotecas where slug = 'mariano-moreno')) <> 12 then
    raise exception 'FALLA semilla de áreas';
  end if;
  raise notice 'OK 008 CA1: % ejemplares, stock coherente, préstamos asignados', (select count(*) from ejemplares);
end $$;

\echo '== 008: admin A opera =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  l uuid;
  inv int[];
  e1 uuid; e2 uuid;
  u uuid := (select id from usuarios where biblioteca_id = b limit 1);
  ult int := (select max(inventario) from ejemplares where biblioteca_id = b);
begin
  -- El cliente intenta fijar stock: se ignora.
  insert into libros (titulo, autor, cantidad_total, cantidad_disponible, biblioteca_id)
  values ('Cuentos de la selva', 'Horacio Quiroga', 99, 99, b) returning id into l;
  if (select cantidad_total from libros where id = l) <> 0 then raise exception 'FALLA R4: el cliente fijó el stock'; end if;

  select array_agg(n order by n) into inv from agregar_ejemplares(l, 3, 'donacion', 'Familia Pérez') as n;
  if inv <> array[ult + 1, ult + 2, ult + 3] then raise exception 'FALLA R1: inventario no correlativo %', inv; end if;
  if (select (cantidad_total, cantidad_disponible) from libros where id = l) <> (3, 3) then raise exception 'FALLA R4: stock tras alta'; end if;

  -- El número lo pone la base aunque el cliente mande otro.
  insert into ejemplares (biblioteca_id, libro_id, inventario) values (b, l, 1) returning id into e1;
  if (select inventario from ejemplares where id = e1) <> ult + 4 then raise exception 'FALLA R1: el cliente eligió el inventario'; end if;

  update libros set cantidad_total = 50, cantidad_disponible = 50, titulo = 'Cuentos de la selva (ed. 2)' where id = l;
  if (select (cantidad_total, titulo) from libros where id = l) <> (4, 'Cuentos de la selva (ed. 2)'::text) then
    raise exception 'FALLA R4: edición de stock aceptada o título perdido';
  end if;

  -- Préstamo de un ejemplar; el mismo ejemplar no se presta dos veces (CA2).
  insert into prestamos (libro_id, ejemplar_id, usuario_id, usuario_nombre, libro_titulo, fecha_prestamo, fecha_devolucion_esperada, estado, biblioteca_id)
  values (l, e1, u, 'x', 'x', current_date, current_date + 7, 'activo', b);
  if (select cantidad_disponible from libros where id = l) <> 3 then raise exception 'FALLA: préstamo no descontó'; end if;
  begin
    insert into prestamos (libro_id, ejemplar_id, usuario_id, usuario_nombre, libro_titulo, fecha_prestamo, fecha_devolucion_esperada, estado, biblioteca_id)
    values (l, e1, u, 'x', 'x', current_date, current_date + 7, 'activo', b);
    raise exception 'FALLA CA2: ejemplar prestado dos veces';
  exception when unique_violation then null;
  end;

  -- Ejemplar de otro libro: rechazado.
  select id into e2 from ejemplares where libro_id <> l and biblioteca_id = b and baja_fecha is null limit 1;
  begin
    insert into prestamos (libro_id, ejemplar_id, usuario_id, usuario_nombre, libro_titulo, fecha_prestamo, fecha_devolucion_esperada, estado, biblioteca_id)
    values (l, e2, u, 'x', 'x', current_date, current_date + 7, 'activo', b);
    raise exception 'FALLA R5: ejemplar de otro libro';
  exception when check_violation then null;
  end;

  -- Baja (CA3): baja el total, el ejemplar sigue existiendo; no se deshace ni se borra.
  select id into e2 from ejemplares where libro_id = l and id <> e1 order by inventario limit 1;
  update ejemplares set baja_motivo = 'deterioro', baja_fecha = current_date where id = e2;
  if (select (cantidad_total, cantidad_disponible) from libros where id = l) <> (3, 2) then raise exception 'FALLA CA3: stock tras baja'; end if;
  begin
    update ejemplares set baja_motivo = null, baja_fecha = null where id = e2;
    raise exception 'FALLA R18: baja deshecha';
  exception when check_violation then null;
  end;
  begin
    delete from ejemplares where id = e2;
    if found then raise exception 'FALLA R18: ejemplar borrado'; end if;
  exception when check_violation or insufficient_privilege then null;
  end;
  begin
    update ejemplares set inventario = 7 where id = e1;
    raise exception 'FALLA R1: inventario editado';
  exception when check_violation then null;
  end;

  -- Devolución libera el ejemplar.
  update prestamos set estado = 'devuelto', fecha_devolucion_real = current_date where ejemplar_id = e1;
  if (select cantidad_disponible from libros where id = l) <> 3 then raise exception 'FALLA: devolución no repuso'; end if;

  -- Clasificación en la obra.
  update obras set cdu_clase = '8', cdu = '82-3', niveles = '{segundo_ciclo}', areas = '{Literatura}', genero = 'cuento'
  where id = (select obra_id from libros where id = l);
  begin
    update obras set niveles = '{universidad}' where id = (select obra_id from libros where id = l);
    raise exception 'FALLA R8: nivel inválido';
  exception when check_violation then null;
  end;
  raise notice 'OK 008 admin A: inventario generado, stock protegido, préstamo por ejemplar, bajas';
end $$;
rollback;

\echo '== 008: aislación e inventario por biblioteca =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare b uuid := (select id from bibliotecas where slug = 'escuela-prueba'); l uuid; n int;
begin
  if exists (select 1 from ejemplares e join bibliotecas x on x.id = e.biblioteca_id where x.slug = 'mariano-moreno') then
    raise exception 'FALLA aislación: B ve ejemplares de A';
  end if;
  insert into libros (titulo, biblioteca_id) values ('Libro de B', b) returning id into l;
  select max(x) into n from agregar_ejemplares(l, 2) as x;
  if n <> (select count(*) from ejemplares where biblioteca_id = b) then raise exception 'FALLA R1: numeración por biblioteca (%).', n; end if;
  raise notice 'OK 008 aislación: B numera aparte (%)', n;
end $$;
rollback;

\echo '== 008: visitante =='
begin;
set local role anon;
do $$
begin
  if exists (select 1 from ejemplares) then raise exception 'FALLA: anon ve ejemplares'; end if;
  if (select count(*) from clases_cdu) <> 10 then raise exception 'FALLA: anon no ve CDU'; end if;
  raise notice 'OK 008 visitante: ve CDU, no ve inventarios';
end $$;
rollback;
