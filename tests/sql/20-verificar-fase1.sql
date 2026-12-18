select 'libros' tabla, count(*) filter (where biblioteca_id is null) sin_biblioteca from libros
union all select 'usuarios', count(*) filter (where biblioteca_id is null) from usuarios
union all select 'prestamos', count(*) filter (where biblioteca_id is null) from prestamos
union all select 'servicios_impresion', count(*) filter (where biblioteca_id is null) from servicios_impresion
union all select 'servicios_video', count(*) filter (where biblioteca_id is null) from servicios_video
union all select 'actividades_lectura', count(*) filter (where biblioteca_id is null) from actividades_lectura
union all select 'asistencia_lectura', count(*) filter (where biblioteca_id is null) from asistencia_lectura
union all select 'libros sin obra', count(*) filter (where obra_id is null) from libros;
select (select count(*) from libros) libros, (select count(*) from obras) obras, (select count(*) from bibliotecas) bibliotecas;
select rol, count(*) from membresias group by rol;
select titulo, cantidad_disponible, estado from libros order by titulo;
select titulo, total_antes, disponible_antes, prestamos_activos, total_despues, disponible_despues from correcciones_stock_006 order by titulo;
select convalidated as constraint_validado from pg_constraint where conname = 'libros_disponibilidad_valida';
