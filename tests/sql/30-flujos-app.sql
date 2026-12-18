\set ON_ERROR_STOP 0
\echo '== ADMIN (sesión de la biblioteca) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","email":"bibliotecamarianomoreno9@gmail.com"}';
select 'mi_rol' q, public.mi_rol();
select * from public.mis_membresias();
-- La app actual inserta libros sin biblioteca_id ni obra_id:
insert into libros (titulo, autor, isbn, cantidad_total, cantidad_disponible) values ('El Principito','Saint-Exupéry','978 0 15 601219 5',1,1);
insert into libros (titulo, isbn, cantidad_total, cantidad_disponible) values ('Martín Fierro 3er ej','9789502312345',1,1);
select l.titulo, b.slug, o.titulo obra, o.isbn from libros l join bibliotecas b on b.id=l.biblioteca_id join obras o on o.id=l.obra_id where l.titulo in ('El Principito','Martín Fierro 3er ej');
-- Préstamo nuevo: triggers de stock siguen funcionando
insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada)
  select id, 'aaaaaaaa-0000-0000-0000-000000000001', titulo, 'Ana', current_date+7 from libros where titulo='El Principito';
select titulo, cantidad_disponible, estado from libros where titulo='El Principito';
-- Editar un libro (lo que hace Catalogación)
update libros set ubicacion='Estante 1' where titulo='El Principito';
select count(*) usuarios_visibles from usuarios;
commit;

\echo '== OTRA CUENTA (sin rol) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","email":"otro@ejemplo.com"}';
select count(*) usuarios_visibles, (select count(*) from membresias) membresias_visibles from usuarios;
select * from public.mis_membresias();
insert into obras (titulo) values ('intruso');  -- ESPERADO: error de RLS
rollback;

\echo '== ANON =='
begin;
set local role anon;
select slug from bibliotecas;
select count(*) obras_publicas from obras;
select count(*) usuarios from usuarios;
rollback;
