insert into usuarios (id, nombre, tipo) values ('aaaaaaaa-0000-0000-0000-000000000001','Ana','docente');
insert into libros (id, titulo, autor, isbn, cantidad_total, cantidad_disponible) values
 ('b0000000-0000-0000-0000-000000000001','Martín Fierro','Hernández','978-950-23-1234-5',2,2),
 ('b0000000-0000-0000-0000-000000000002','Martín Fierro (2do ej.)','Hernández','9789502312345',1,1),
 ('b0000000-0000-0000-0000-000000000003','Cuadernillo sin ISBN',null,null,1,1),
 ('b0000000-0000-0000-0000-000000000004','Otro sin ISBN',null,'  ',1,1);
insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada)
 values ('b0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Martín Fierro','Ana', current_date + 7);
insert into servicios_impresion (usuario_nombre, cantidad_copias, tipo_impresion) values ('Ana', 3, 'color');

-- Datos inconsistentes heredados de antes de la spec 001 (como en producción):
-- el constraint libros_disponibilidad_valida es NOT VALID, así que estas filas existen.
alter table libros drop constraint libros_disponibilidad_valida;
insert into libros (id, titulo, cantidad_total, cantidad_disponible) values
 ('b0000000-0000-0000-0000-000000000005','El día que tenga un hermano', 1, 2),          -- disponible > total
 ('b0000000-0000-0000-0000-000000000006','Negativo', 2, -1),                            -- disponible < 0
 ('b0000000-0000-0000-0000-000000000007','Más prestados que ejemplares', 1, 0);         -- 2 préstamos activos, total 1
alter table prestamos disable trigger trigger_actualizar_disponibilidad;
insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada, estado)
 select 'b0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'x', 'Ana', current_date, 'activo'
 from generate_series(1,2);
alter table prestamos enable trigger trigger_actualizar_disponibilidad;
alter table libros add constraint libros_disponibilidad_valida
  check (cantidad_disponible >= 0 and cantidad_disponible <= cantidad_total) not valid;
