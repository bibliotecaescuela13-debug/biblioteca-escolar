-- Spec 006 R12 / CA2, CA3, CA5, CA6, CA7b: test de aislación entre bibliotecas.
-- Cada bloque DO lanza una excepción si algo NO es lo esperado (el script se detiene).
\set ON_ERROR_STOP 1

-- Preparación (como postgres): biblioteca B, su admin y un super admin.
insert into auth.users (id, email) values
  ('33333333-3333-3333-3333-333333333333', 'super@ejemplo.com')
on conflict do nothing;
insert into bibliotecas (id, slug, nombre) values
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'escuela-prueba', 'Biblioteca de Prueba')
on conflict do nothing;
delete from roles where user_id = '22222222-2222-2222-2222-222222222222';
insert into membresias (user_id, biblioteca_id, rol) values
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-00000000000b', 'admin'),
  ('33333333-3333-3333-3333-333333333333', null, 'superadmin')
on conflict do nothing;
insert into usuarios (id, nombre, tipo, biblioteca_id) values
  ('aaaaaaaa-0000-0000-0000-00000000000b', 'Beto (B)', 'docente', 'bbbbbbbb-0000-0000-0000-00000000000b')
on conflict do nothing;
insert into libros (id, titulo, isbn, cantidad_total, cantidad_disponible, biblioteca_id) values
  ('b0000000-0000-0000-0000-00000000000b', 'Martín Fierro en B', '9789502312345', 1, 1, 'bbbbbbbb-0000-0000-0000-00000000000b')
on conflict do nothing;

\echo '== Admin A (Mariano Moreno) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare n int; ok boolean;
begin
  if public.mi_rol() <> 'admin' then raise exception 'FALLA: mi_rol de A debería ser admin'; end if;

  select count(*) into n from usuarios where biblioteca_id = 'bbbbbbbb-0000-0000-0000-00000000000b';
  if n <> 0 then raise exception 'FALLA CA2: A ve % usuarios de B', n; end if;
  select count(*) into n from usuarios;
  if n = 0 then raise exception 'FALLA: A no ve sus propios usuarios'; end if;

  -- Escribir en B
  begin
    insert into usuarios (nombre, tipo, biblioteca_id) values ('intruso', 'docente', 'bbbbbbbb-0000-0000-0000-00000000000b');
    raise exception 'FALLA CA2: A pudo insertar un usuario en B';
  exception when insufficient_privilege then null;
  end;
  update usuarios set nombre = 'hackeado' where id = 'aaaaaaaa-0000-0000-0000-00000000000b';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA CA2: A modificó un usuario de B'; end if;

  -- Préstamo que mezcla libro de B con usuario de A (CA3)
  begin
    insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada)
    values ('b0000000-0000-0000-0000-00000000000b', 'aaaaaaaa-0000-0000-0000-000000000001', 'x', 'Ana', current_date + 7);
    raise exception 'FALLA CA3: se registró un préstamo con libro de otra biblioteca';
  exception when foreign_key_violation or insufficient_privilege or check_violation or raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;

  -- Obra compartida con B: A no la puede editar (CA7b)
  update obras set titulo = 'cambiado por A' where isbn = '9789502312345';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA CA7b: A editó una obra que B también tiene'; end if;

  -- Su propio libro sigue funcionando: préstamo descuenta stock
  insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada)
  values ('b0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'Cuadernillo', 'Ana', current_date + 7);
  select cantidad_disponible = 0 into ok from libros where id = 'b0000000-0000-0000-0000-000000000003';
  if not ok then raise exception 'FALLA: el trigger de stock no descontó'; end if;

  -- La app actual inserta sin biblioteca_id: debe ir a Mariano Moreno
  insert into usuarios (nombre, tipo) values ('Nuevo sin biblioteca', 'padre');
  raise notice 'OK admin A';
end $$;
rollback;

\echo '== Admin B =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare n int;
begin
  select count(*) into n from usuarios;
  if n <> 1 then raise exception 'FALLA CA2: B debería ver 1 usuario (el suyo) y ve %', n; end if;
  select count(*) into n from prestamos;
  if n <> 0 then raise exception 'FALLA CA2: B ve % préstamos de A', n; end if;
  -- B tampoco es admin de A: insertar "sin biblioteca" cae en el default (A) y debe fallar
  begin
    insert into usuarios (nombre, tipo) values ('x', 'padre');
    raise exception 'FALLA: B insertó en la biblioteca por defecto (A)';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK admin B';
end $$;
rollback;

\echo '== Super admin =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333"}';
do $$
declare n int;
begin
  select count(*) into n from usuarios;
  if n <> 0 then raise exception 'FALLA CA5: el super admin ve % usuarios', n; end if;
  select count(*) into n from public.estadisticas_bibliotecas();
  if n <> 2 then raise exception 'FALLA CA5: estadísticas deberían listar 2 bibliotecas y listan %', n; end if;
  update obras set descripcion = 'revisada' where isbn = '9789502312345';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA CA7b: el super admin no pudo editar la obra compartida'; end if;
  raise notice 'OK super admin';
end $$;
rollback;

\echo '== Biblioteca inactiva (CA6) =='
update bibliotecas set activa = false where slug = 'escuela-prueba';
begin;
set local role anon;
do $$
declare n int;
begin
  select count(*) into n from libros where biblioteca_id = 'bbbbbbbb-0000-0000-0000-00000000000b';
  if n <> 0 then raise exception 'FALLA CA6: el OPAC muestra libros de una biblioteca inactiva'; end if;
  raise notice 'OK OPAC oculta inactiva';
end $$;
rollback;
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare n int;
begin
  update usuarios set nombre = 'x';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA CA6: un admin de biblioteca inactiva pudo escribir'; end if;
  raise notice 'OK inactiva bloquea escrituras';
end $$;
rollback;
update bibliotecas set activa = true where slug = 'escuela-prueba';

\echo '== TODOS LOS TESTS DE AISLACIÓN PASARON =='
