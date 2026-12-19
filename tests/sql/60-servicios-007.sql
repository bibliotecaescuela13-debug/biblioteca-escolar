-- Spec 007 fase 1 (T5): reglas de usos, años lectivos e impresión, probadas como admin real.
-- Cada bloque DO lanza "FALLA …" si algo no es lo esperado.
\set ON_ERROR_STOP 1

-- Preparación (como postgres): un padre (comunidad) y un estudiante en Mariano Moreno.
insert into usuarios (id, nombre, tipo) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Pedro (padre)', 'padre'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Luz (estudiante)', 'estudiante')
on conflict do nothing;

\echo '== Semilla =='
do $$
begin
  if (select count(*) from anios_lectivos) <> 1 or (select count(*) from turnos) <> 2
     or (select count(*) from franjas_horarias) <> 4 or (select count(*) from espacios) <> 2
     or (select count(*) from servicios) <> 3 then
    raise exception 'FALLA semilla: cantidades inesperadas';
  end if;
  raise notice 'OK semilla';
end $$;

\echo '== Admin A: agenda =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  anio uuid := (select id from anios_lectivos where biblioteca_id = b);
  manana uuid := (select id from turnos where nombre = 'Mañana' and biblioteca_id = b);
  f2 uuid := (select id from franjas_horarias where nombre = '2ª hora' and biblioteca_id = b);
  video uuid := (select id from espacios where nombre = 'Sala de video' and biblioteca_id = b);
  srv uuid := (select id from servicios where nombre = 'Video' and biblioteca_id = b);
  ana uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  g4b uuid; g5a uuid; u1 uuid;
begin
  insert into grupos (biblioteca_id, anio_lectivo_id, grado, seccion, turno_id, nombre, docente_id)
  values (b, anio, '4', 'B', manana, '4° B', ana) returning id into g4b;
  insert into grupos (biblioteca_id, anio_lectivo_id, grado, seccion, turno_id, nombre, docente_id)
  values (b, anio, '5', 'A', manana, '5° A', ana) returning id into g5a;

  -- R9: nombre único por año
  begin
    insert into grupos (biblioteca_id, anio_lectivo_id, nombre) values (b, anio, '4° B');
    raise exception 'FALLA R9: grupo duplicado';
  exception when unique_violation then null;
  end;

  -- R6: franja superpuesta en el mismo turno
  begin
    insert into franjas_horarias (biblioteca_id, turno_id, nombre, hora_inicio, hora_fin)
    values (b, manana, 'pisada', '08:30', '09:30');
    raise exception 'FALLA R6: franja superpuesta aceptada';
  exception when exclusion_violation then null;
  end;

  -- CA1 / R13: misma sala, fecha y franja
  insert into usos (biblioteca_id, anio_lectivo_id, fecha, franja_id, espacio_id, servicio_id, grupo_id, docente_id)
  values (b, anio, '2027-04-15', f2, video, srv, g4b, ana) returning id into u1;
  begin
    insert into usos (biblioteca_id, anio_lectivo_id, fecha, franja_id, espacio_id, servicio_id, grupo_id, docente_id)
    values (b, anio, '2027-04-15', f2, video, srv, g5a, ana);
    raise exception 'FALLA R13: doble reserva aceptada';
  exception when unique_violation then null;
  end;

  -- CA2: cancelar libera la franja
  update usos set estado = 'cancelado' where id = u1;
  insert into usos (biblioteca_id, anio_lectivo_id, fecha, franja_id, espacio_id, servicio_id, grupo_id, docente_id)
  values (b, anio, '2027-04-15', f2, video, srv, g5a, ana);

  -- R11: responsable no docente
  begin
    insert into usos (biblioteca_id, anio_lectivo_id, fecha, franja_id, espacio_id, servicio_id, grupo_id, docente_id)
    values (b, anio, '2027-04-16', f2, video, srv, g4b, 'aaaaaaaa-0000-0000-0000-000000000003');
    raise exception 'FALLA R11: estudiante como responsable';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;

  -- R14: fecha fuera del año
  begin
    insert into usos (biblioteca_id, anio_lectivo_id, fecha, franja_id, espacio_id, servicio_id, grupo_id, docente_id)
    values (b, anio, '2028-01-10', f2, video, srv, g4b, ana);
    raise exception 'FALLA R14: fecha fuera del año aceptada';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;

  -- Aislación: un uso con espacio de otra biblioteca no puede existir (FK compuesta)
  raise notice 'OK agenda (R6, R9, R11, R13, R14, CA1, CA2)';
end $$;
commit;

\echo '== Admin A: impresión y cobro =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  anio uuid := (select id from anios_lectivos where biblioteca_id = b);
  ana uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  pedro uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  i1 uuid; v numeric;
begin
  -- Sin tarifa: rechaza (salvo sin cargo)
  begin
    insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion)
    values (b, anio, '2027-04-01', ana, 10, 'color');
    raise exception 'FALLA: impresión sin tarifa aceptada';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, sin_cargo, motivo_sin_cargo)
  values (b, anio, '2027-04-01', ana, 50, 'blanco_negro', true, 'Comunicado institucional');

  insert into tarifas (biblioteca_id, tipo_impresion, tipo_usuario, precio, vigente_desde) values
    (b, 'color', 'docente', 100, '2027-03-01'),
    (b, 'blanco_negro', 'comunidad', 50, '2027-03-01');

  -- R17: el importe lo calcula la base, ignora lo que mande el cliente
  insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, importe)
  values (b, anio, '2027-04-02', ana, 3, 'color', 1) returning id, importe into i1, v;
  if v <> 300 then raise exception 'FALLA R17: importe % (esperaba 300)', v; end if;

  -- CA4: nueva tarifa no cambia lo anterior
  insert into tarifas (biblioteca_id, tipo_impresion, tipo_usuario, precio, vigente_desde)
  values (b, 'color', 'docente', 150, '2027-05-01');
  if (select importe from impresiones where id = i1) <> 300 then raise exception 'FALLA CA4: cambió el importe'; end if;
  insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion)
  values (b, anio, '2027-05-02', ana, 1, 'color') returning importe into v;
  if v <> 150 then raise exception 'FALLA R17: no usó la tarifa nueva (%)', v; end if;

  -- Inmutable: editar falla, anular con motivo funciona
  begin
    update impresiones set copias = 1 where id = i1;
    raise exception 'FALLA: se editó una impresión';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  update impresiones set anulada = true, motivo_anulacion = 'cargada dos veces' where id = i1;
  delete from impresiones where id = i1;  -- sin política de delete: no borra nada
  if not exists (select 1 from impresiones where id = i1) then raise exception 'FALLA: se borró una impresión'; end if;

  -- R18: la comunidad no tiene cuenta corriente
  begin
    insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, a_cuenta)
    values (b, anio, '2027-05-02', pedro, 2, 'blanco_negro', true);
    raise exception 'FALLA R18: comunidad a cuenta';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;

  -- CA3b / R20b: tope 5000, saldo 4800, +300 a cuenta se rechaza; pagada en el momento se acepta
  perform public.fijar_tope_deuda(b, 5000);
  insert into tarifas (biblioteca_id, tipo_impresion, tipo_usuario, precio, vigente_desde)
  values (b, 'blanco_negro', 'docente', 100, '2027-03-01');
  insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, a_cuenta)
  values (b, anio, '2027-04-03', ana, 48, 'blanco_negro', true);  -- 4800
  if (select saldo from saldos_cuenta_corriente where usuario_id = ana) <> 4800 then
    raise exception 'FALLA: saldo %', (select saldo from saldos_cuenta_corriente where usuario_id = ana);
  end if;
  begin
    insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, a_cuenta)
    values (b, anio, '2027-04-04', ana, 3, 'blanco_negro', true);
    raise exception 'FALLA CA3b: superó el tope';
  exception when check_violation then
    if sqlerrm like 'FALLA%' then raise; end if;
    if sqlerrm not like '%saldo actual $4800%' then raise exception 'FALLA CA3b: mensaje sin saldo: %', sqlerrm; end if;
  end;
  insert into impresiones (biblioteca_id, anio_lectivo_id, fecha, usuario_id, copias, tipo_impresion, a_cuenta)
  values (b, anio, '2027-04-04', ana, 3, 'blanco_negro', false);  -- pagada en el momento: OK

  -- R19: un pago baja el saldo; tampoco se edita
  insert into pagos (biblioteca_id, anio_lectivo_id, usuario_id, fecha, importe, medio)
  values (b, anio, ana, '2027-04-10', 2000, 'efectivo');
  if (select saldo from saldos_cuenta_corriente where usuario_id = ana) <> 2800 then raise exception 'FALLA R19: saldo tras pago'; end if;
  begin
    update pagos set importe = 1 where usuario_id = ana;
    raise exception 'FALLA: se editó un pago';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  raise notice 'OK impresión (R17, R18, R19, R20, R20b, CA3b, CA4)';
end $$;
commit;

\echo '== Admin A: cierre de año (CA3, R3) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  v_anio uuid := (select id from anios_lectivos where biblioteca_id = b);
  nuevo uuid;
  ana uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
begin
  update anios_lectivos set estado = 'cerrado' where id = v_anio;
  -- R1: no puede haber dos abiertos
  insert into anios_lectivos (biblioteca_id, anio, fecha_inicio, fecha_fin) values (b, 2028, '2028-03-01', '2028-12-15') returning id into nuevo;
  begin
    insert into anios_lectivos (biblioteca_id, anio, fecha_inicio, fecha_fin) values (b, 2029, '2029-03-01', '2029-12-15');
    raise exception 'FALLA R1: dos años abiertos';
  exception when unique_violation then null;
  end;
  -- R3: nada cambia en el año cerrado
  begin
    update grupos set integrantes = 30 where anio_lectivo_id = v_anio;
    raise exception 'FALLA R3: se editó un grupo de un año cerrado';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    delete from usos where anio_lectivo_id = v_anio;
    raise exception 'FALLA R3: se borró un uso de un año cerrado';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  begin
    insert into pagos (biblioteca_id, anio_lectivo_id, usuario_id, importe, medio, fecha) values (b, v_anio, ana, 10, 'efectivo', '2027-06-01');
    raise exception 'FALLA R3: pago en año cerrado';
  exception when check_violation then if sqlerrm like 'FALLA%' then raise; end if;
  end;
  -- R5: la deuda sigue en el año nuevo y se paga ahí
  if (select saldo from saldos_cuenta_corriente where usuario_id = ana) <> 2800 then raise exception 'FALLA R5: saldo perdido'; end if;
  insert into pagos (biblioteca_id, anio_lectivo_id, usuario_id, importe, medio, fecha) values (b, nuevo, ana, 2800, 'transferencia', '2028-03-05');
  if (select saldo from saldos_cuenta_corriente where usuario_id = ana) <> 0 then raise exception 'FALLA R5: saldo no saldado'; end if;
  raise notice 'OK cierre de año (R1, R3, R5, CA3)';
end $$;
rollback;

\echo '== Admin B: aislación =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare n int; b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
begin
  select (select count(*) from grupos) + (select count(*) from usos) + (select count(*) from impresiones)
       + (select count(*) from pagos) + (select count(*) from anios_lectivos) + (select count(*) from saldos_cuenta_corriente)
  into n;
  if n <> 0 then raise exception 'FALLA aislación: B ve % filas de A', n; end if;
  begin
    perform public.fijar_tope_deuda(b, 999999);
    raise exception 'FALLA: B cambió el tope de A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into espacios (biblioteca_id, nombre) values (b, 'intruso');
    raise exception 'FALLA: B creó un espacio en A';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK aislación 007';
end $$;
rollback;
