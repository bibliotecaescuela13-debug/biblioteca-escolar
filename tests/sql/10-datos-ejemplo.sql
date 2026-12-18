insert into usuarios (id, nombre, tipo) values ('aaaaaaaa-0000-0000-0000-000000000001','Ana','docente');
insert into libros (id, titulo, autor, isbn, cantidad_total, cantidad_disponible) values
 ('b0000000-0000-0000-0000-000000000001','Martín Fierro','Hernández','978-950-23-1234-5',2,2),
 ('b0000000-0000-0000-0000-000000000002','Martín Fierro (2do ej.)','Hernández','9789502312345',1,1),
 ('b0000000-0000-0000-0000-000000000003','Cuadernillo sin ISBN',null,null,1,1),
 ('b0000000-0000-0000-0000-000000000004','Otro sin ISBN',null,'  ',1,1);
insert into prestamos (libro_id, usuario_id, libro_titulo, usuario_nombre, fecha_devolucion_esperada)
 values ('b0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Martín Fierro','Ana', current_date + 7);
insert into servicios_impresion (usuario_nombre, cantidad_copias, tipo_impresion) values ('Ana', 3, 'color');
