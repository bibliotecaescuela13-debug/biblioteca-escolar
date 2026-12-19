-- Spec 008 fase A: ejemplares con inventario generado, CDU simplificada con colores,
-- datos pedagógicos y stock recalculado desde los hechos.
-- Idempotente. Migra el catálogo existente: cada libro con cantidad_total = n recibe n
-- ejemplares y cada préstamo no devuelto se asigna a uno. Si algún libro tiene más préstamos
-- abiertos que ejemplares, ABORTA sin cambiar nada (el editor corre todo en una transacción).
-- Las diferencias de stock que encuentre se corrigen según los hechos y quedan registradas
-- en correcciones_stock_008 (como en la spec 006).

------------------------------------------------------------------------------------------
-- 1. Clasificación (compartida en obras) y listas controladas
------------------------------------------------------------------------------------------

create table if not exists public.clases_cdu (
  codigo text primary key,
  nombre text not null,
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  orden smallint not null
);
alter table public.clases_cdu enable row level security;
drop policy if exists "Clases CDU son publicas" on public.clases_cdu;
create policy "Clases CDU son publicas" on public.clases_cdu for select to anon, authenticated using (true);

-- CDU simplificada para bibliotecas escolares (la clase 4 está vacante en la CDU desde 1964).
insert into public.clases_cdu (codigo, nombre, color, orden) values
  ('0',     'Generalidades',                      '#6b7280', 0),
  ('1',     'Filosofía y Psicología',             '#7c3aed', 1),
  ('2',     'Religión',                           '#a16207', 2),
  ('3',     'Ciencias Sociales',                  '#ea580c', 3),
  ('5',     'Ciencias Naturales y Matemática',    '#16a34a', 5),
  ('6',     'Tecnología y Salud',                 '#0891b2', 6),
  ('7',     'Arte, Juegos y Deportes',            '#db2777', 7),
  ('8',     'Literatura',                         '#dc2626', 8),
  ('8-LIJ', 'Literatura Infantil y Juvenil',      '#facc15', 9),
  ('9',     'Historia, Geografía y Biografías',   '#2563eb', 10)
on conflict (codigo) do update set nombre = excluded.nombre, color = excluded.color, orden = excluded.orden;

alter table public.obras add column if not exists cdu_clase text references public.clases_cdu (codigo);
alter table public.obras add column if not exists cdu text;
alter table public.obras add column if not exists niveles text[] not null default '{}';
alter table public.obras add column if not exists areas text[] not null default '{}';
alter table public.obras add column if not exists materias text[] not null default '{}';
alter table public.obras add column if not exists genero text;
alter table public.obras add column if not exists tipo_material text not null default 'libro';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'obras_niveles_validos') then
    alter table public.obras add constraint obras_niveles_validos
      check (niveles <@ array['inicial', 'primer_ciclo', 'segundo_ciclo', 'secundario', 'docentes']);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'obras_genero_valido') then
    alter table public.obras add constraint obras_genero_valido
      check (genero is null or genero in ('cuento', 'novela', 'poesia', 'teatro', 'historieta', 'informativo', 'biografia', 'otro'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'obras_tipo_material_valido') then
    alter table public.obras add constraint obras_tipo_material_valido
      check (tipo_material in ('libro', 'manual', 'revista', 'mapa', 'juego', 'dvd', 'otro'));
  end if;
end;
$$;

-- Signatura topográfica: si queda vacía, la app la calcula (CDU + autor + título).
alter table public.libros add column if not exists signatura text;

create table if not exists public.areas_catalogo (
  biblioteca_id uuid not null references public.bibliotecas (id) on delete cascade,
  nombre text not null check (trim(nombre) <> ''),
  primary key (biblioteca_id, nombre)
);
create table if not exists public.materias_catalogo (
  biblioteca_id uuid not null references public.bibliotecas (id) on delete cascade,
  nombre text not null check (trim(nombre) <> ''),
  primary key (biblioteca_id, nombre)
);

do $$
declare t text;
begin
  foreach t in array array['areas_catalogo', 'materias_catalogo'] loop
    execute format('alter table public.%I enable row level security', t);
    -- Sin datos personales: el OPAC las usa para filtrar.
    execute format('drop policy if exists "Lectura publica" on public.%I', t);
    execute format('create policy "Lectura publica" on public.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "Admin de la biblioteca" on public.%I', t);
    execute format('create policy "Admin de la biblioteca" on public.%I for all to authenticated
                    using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id))', t);
  end loop;
end;
$$;

create or replace function public.sembrar_areas(b uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.areas_catalogo (biblioteca_id, nombre)
  select b, a from unnest(array[
    'Prácticas del Lenguaje', 'Literatura', 'Literatura Infantil y Juvenil', 'Matemática',
    'Ciencias Naturales', 'Ciencias Sociales', 'Formación Ética y Ciudadana', 'Educación Artística',
    'Educación Física', 'Inglés', 'Educación Tecnológica', 'ESI'
  ]) as a
  on conflict do nothing;
$$;
revoke all on function public.sembrar_areas(uuid) from public;

select public.sembrar_areas(id) from public.bibliotecas;

create or replace function public.sembrar_areas_nueva_biblioteca()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.sembrar_areas(new.id);
  return new;
end;
$$;
drop trigger if exists trigger_sembrar_areas on public.bibliotecas;
create trigger trigger_sembrar_areas after insert on public.bibliotecas
for each row execute function public.sembrar_areas_nueva_biblioteca();

------------------------------------------------------------------------------------------
-- 2. Ejemplares con inventario generado por la base (R1–R3)
------------------------------------------------------------------------------------------

create table if not exists public.contadores_inventario (
  biblioteca_id uuid primary key references public.bibliotecas (id) on delete cascade,
  ultimo integer not null default 0
);
alter table public.contadores_inventario enable row level security;  -- sin políticas: solo el trigger

create table if not exists public.ejemplares (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas (id) on delete restrict,
  libro_id uuid not null,
  inventario integer not null,
  inventario_anterior text,
  estado_fisico text not null default 'bueno' check (estado_fisico in ('bueno', 'regular', 'deteriorado')),
  procedencia text not null default 'compra'
    check (procedencia in ('compra', 'donacion', 'ministerio', 'otro', 'desconocida')),
  procedencia_detalle text,
  fecha_ingreso date not null default current_date,
  baja_motivo text check (baja_motivo in ('deterioro', 'extravio', 'no_devuelto', 'descarte', 'otro')),
  baja_detalle text,
  baja_fecha date,
  created_at timestamptz not null default now(),
  constraint ejemplares_inventario_unico unique (biblioteca_id, inventario),
  constraint ejemplares_id_biblioteca_key unique (id, biblioteca_id),
  constraint ejemplares_baja_completa check ((baja_motivo is null) = (baja_fecha is null)),
  constraint ejemplares_libro_misma_biblioteca foreign key (libro_id, biblioteca_id)
    references public.libros (id, biblioteca_id) on delete restrict
);
create index if not exists idx_ejemplares_libro on public.ejemplares (libro_id);

-- El número lo pone la base: lo que mande el cliente se ignora. El update bloquea la fila del
-- contador, así dos altas simultáneas nunca reciben el mismo número (sin huecos, por biblioteca).
create or replace function public.asignar_inventario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.contadores_inventario as c (biblioteca_id, ultimo)
  values (new.biblioteca_id, 1)
  on conflict (biblioteca_id) do update set ultimo = c.ultimo + 1
  returning c.ultimo into new.inventario;
  return new;
end;
$$;
drop trigger if exists trigger_asignar_inventario on public.ejemplares;
create trigger trigger_asignar_inventario before insert on public.ejemplares
for each row execute function public.asignar_inventario();

-- Un ejemplar no cambia de identidad y una baja no se deshace (R18): se anula, no se borra.
create or replace function public.proteger_ejemplar()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un ejemplar no se borra: dalo de baja con un motivo' using errcode = 'check_violation';
  end if;
  if (new.biblioteca_id, new.libro_id, new.inventario) is distinct from (old.biblioteca_id, old.libro_id, old.inventario) then
    raise exception 'El inventario, el libro y la biblioteca de un ejemplar no se cambian' using errcode = 'check_violation';
  end if;
  if old.baja_fecha is not null and (new.baja_motivo, new.baja_fecha) is distinct from (old.baja_motivo, old.baja_fecha) then
    raise exception 'Una baja no se deshace: cargá un ejemplar nuevo' using errcode = 'check_violation';
  end if;
  if old.baja_fecha is null and new.baja_fecha is not null and exists (
    select 1 from public.prestamos p where p.ejemplar_id = new.id and coalesce(p.estado, 'activo') <> 'devuelto'
  ) and new.baja_motivo not in ('extravio', 'no_devuelto') then
    raise exception 'El ejemplar está prestado: registrá la devolución o dalo de baja como extraviado o no devuelto'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
drop trigger if exists trigger_proteger_ejemplar on public.ejemplares;
create trigger trigger_proteger_ejemplar before update or delete on public.ejemplares
for each row execute function public.proteger_ejemplar();

alter table public.ejemplares enable row level security;
drop policy if exists "Admin lee ejemplares" on public.ejemplares;
create policy "Admin lee ejemplares" on public.ejemplares for select to authenticated using (public.es_admin_de(biblioteca_id));
drop policy if exists "Admin carga ejemplares" on public.ejemplares;
create policy "Admin carga ejemplares" on public.ejemplares for insert to authenticated with check (public.es_admin_de(biblioteca_id));
drop policy if exists "Admin edita ejemplares" on public.ejemplares;
create policy "Admin edita ejemplares" on public.ejemplares for update to authenticated
  using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id));

-- Alta en serie atómica: n ejemplares de un libro. Devuelve los números asignados.
create or replace function public.agregar_ejemplares(
  p_libro uuid, p_cantidad integer, p_procedencia text default 'compra',
  p_detalle text default null, p_fecha date default current_date
)
returns setof integer
language plpgsql
set search_path = public
as $$
declare b uuid;
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 200 then
    raise exception 'La cantidad de ejemplares debe estar entre 1 y 200' using errcode = 'check_violation';
  end if;
  select biblioteca_id into b from public.libros where id = p_libro;  -- RLS: solo libros visibles
  if b is null then raise exception 'Libro inexistente' using errcode = 'foreign_key_violation'; end if;
  return query
  insert into public.ejemplares (biblioteca_id, libro_id, procedencia, procedencia_detalle, fecha_ingreso)
  select b, p_libro, p_procedencia, nullif(trim(p_detalle), ''), coalesce(p_fecha, current_date)
  from generate_series(1, p_cantidad)
  returning inventario;
end;
$$;
revoke all on function public.agregar_ejemplares(uuid, integer, text, text, date) from public;
grant execute on function public.agregar_ejemplares(uuid, integer, text, text, date) to authenticated;

------------------------------------------------------------------------------------------
-- 3. Préstamo de un ejemplar concreto (R5)
------------------------------------------------------------------------------------------

alter table public.prestamos add column if not exists ejemplar_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'prestamos_ejemplar_misma_biblioteca') then
    alter table public.prestamos add constraint prestamos_ejemplar_misma_biblioteca
      foreign key (ejemplar_id, biblioteca_id) references public.ejemplares (id, biblioteca_id) on delete restrict;
  end if;
end;
$$;
-- Un ejemplar no puede estar prestado dos veces a la vez (misma técnica que la agenda).
create unique index if not exists prestamos_un_prestamo_por_ejemplar
  on public.prestamos (ejemplar_id) where ejemplar_id is not null and estado <> 'devuelto';

create or replace function public.validar_ejemplar_prestamo()
returns trigger
language plpgsql
set search_path = public
as $$
declare e public.ejemplares;
begin
  if new.ejemplar_id is null then return new; end if;
  select * into e from public.ejemplares where id = new.ejemplar_id;
  if e.libro_id is distinct from new.libro_id then
    raise exception 'El ejemplar % no corresponde a ese libro', e.inventario using errcode = 'check_violation';
  end if;
  if e.baja_fecha is not null and coalesce(new.estado, 'activo') <> 'devuelto'
     and (tg_op = 'INSERT' or old.ejemplar_id is distinct from new.ejemplar_id or old.estado = 'devuelto') then
    raise exception 'El ejemplar % está dado de baja', e.inventario using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
drop trigger if exists trigger_validar_ejemplar_prestamo on public.prestamos;
create trigger trigger_validar_ejemplar_prestamo before insert or update on public.prestamos
for each row execute function public.validar_ejemplar_prestamo();

------------------------------------------------------------------------------------------
-- 4. Migración de datos (R11): ejemplares desde cantidad_total y préstamos asignados
------------------------------------------------------------------------------------------

create table if not exists public.correcciones_stock_008 (
  libro_id uuid primary key,
  titulo text,
  total_antes integer,
  disponible_antes integer,
  prestamos_abiertos integer,
  total_despues integer,
  disponible_despues integer,
  corregido_en timestamptz not null default now()
);
alter table public.correcciones_stock_008 enable row level security;
drop policy if exists "Superadmin lee correcciones 008" on public.correcciones_stock_008;
create policy "Superadmin lee correcciones 008" on public.correcciones_stock_008 for select to authenticated
  using (public.es_superadmin());

do $$
declare
  p record;
  e uuid;
  sin_lugar text;
begin
  -- Foto del stock antes de tocar nada (solo la primera vez).
  insert into public.correcciones_stock_008 (libro_id, titulo, total_antes, disponible_antes, prestamos_abiertos)
  select l.id, l.titulo, l.cantidad_total, l.cantidad_disponible,
         (select count(*) from public.prestamos x where x.libro_id = l.id and coalesce(x.estado, 'activo') <> 'devuelto')
  from public.libros l
  where not exists (select 1 from public.ejemplares x where x.libro_id = l.id)
  on conflict (libro_id) do nothing;

  -- Ejemplares: uno por unidad de cantidad_total, en orden de alta del libro.
  insert into public.ejemplares (biblioteca_id, libro_id, procedencia, fecha_ingreso)
  select l.biblioteca_id, l.id, 'desconocida', l.created_at::date
  from public.libros l
  cross join lateral generate_series(1, greatest(coalesce(l.cantidad_total, 0), 0)) as g
  where not exists (select 1 from public.ejemplares x where x.libro_id = l.id)
  order by l.biblioteca_id, l.created_at, l.id, g;

  -- Préstamos abiertos sin ejemplar: el primero libre de su libro.
  for p in
    select id, libro_id from public.prestamos
    where ejemplar_id is null and coalesce(estado, 'activo') <> 'devuelto'
    order by fecha_prestamo, created_at
  loop
    select x.id into e from public.ejemplares x
    where x.libro_id = p.libro_id and x.baja_fecha is null
      and not exists (select 1 from public.prestamos q
                      where q.ejemplar_id = x.id and coalesce(q.estado, 'activo') <> 'devuelto')
    order by x.inventario limit 1;
    if e is null then
      select titulo into sin_lugar from public.libros where id = p.libro_id;
      raise exception 'Abortado: "%" tiene más préstamos abiertos que ejemplares. Revisá esos préstamos y volvé a aplicar.', sin_lugar;
    end if;
    update public.prestamos set ejemplar_id = e where id = p.id;
  end loop;
end;
$$;

------------------------------------------------------------------------------------------
-- 5. Stock recalculado desde los hechos (R4, regla 2)
------------------------------------------------------------------------------------------
-- total = ejemplares sin baja; disponible = total − préstamos no devueltos.
-- Reemplaza el "sumar y restar" de los triggers anteriores: así no se puede desincronizar.

create or replace function public.recalcular_stock(p_libro uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  t integer;
  pr integer;
begin
  if p_libro is null then return; end if;
  select count(*) into t from public.ejemplares where libro_id = p_libro and baja_fecha is null;
  select count(*) into pr from public.prestamos where libro_id = p_libro and coalesce(estado, 'activo') <> 'devuelto';
  if pr > t then
    raise exception 'El libro ya no tiene ejemplares disponibles.' using errcode = '23514';
  end if;
  perform set_config('biblioteca.recalculando_stock', 'on', true);
  update public.libros
  set cantidad_total = t,
      cantidad_disponible = t - pr,
      estado = case when t - pr > 0 then 'disponible' else 'prestado' end
  where id = p_libro;
  perform set_config('biblioteca.recalculando_stock', 'off', true);
end;
$$;

-- El cliente no fija el stock: en altas arranca en 0 (lo suben los ejemplares) y en ediciones
-- se conservan los valores. Solo recalcular_stock puede cambiarlos.
create or replace function public.proteger_stock_libro()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('biblioteca.recalculando_stock', true), 'off') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.cantidad_total := 0;
    new.cantidad_disponible := 0;
    new.estado := 'prestado';
  else
    new.cantidad_total := old.cantidad_total;
    new.cantidad_disponible := old.cantidad_disponible;
    new.estado := old.estado;
  end if;
  return new;
end;
$$;

-- Préstamos: mismo trigger de siempre, cuerpo nuevo.
create or replace function public.actualizar_disponibilidad_libro()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.recalcular_stock(old.libro_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.libro_id is distinct from old.libro_id) then
    perform public.recalcular_stock(new.libro_id);
  end if;
  return coalesce(new, old);
end;
$$;

-- El ajuste por total quedó sin uso (el total ya no se edita a mano).
drop trigger if exists trigger_ajustar_disponibilidad_por_total on public.libros;
create or replace function public.ajustar_disponibilidad_por_total()
returns trigger language plpgsql as $$ begin return new; end; $$;

create or replace function public.stock_por_ejemplares()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform public.recalcular_stock(coalesce(new.libro_id, old.libro_id));
  return coalesce(new, old);
end;
$$;
drop trigger if exists trigger_stock_por_ejemplares on public.ejemplares;
create trigger trigger_stock_por_ejemplares after insert or update of baja_fecha on public.ejemplares
for each row execute function public.stock_por_ejemplares();

-- Recalcular todo una vez y registrar diferencias.
do $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from public.libros loop
    perform public.recalcular_stock(r.id);
  end loop;

  update public.correcciones_stock_008 c
  set total_despues = l.cantidad_total, disponible_despues = l.cantidad_disponible
  from public.libros l
  where l.id = c.libro_id and c.total_despues is null;

  delete from public.correcciones_stock_008
  where total_antes is not distinct from total_despues and disponible_antes is not distinct from disponible_despues;
  select count(*) into n from public.correcciones_stock_008;
  raise notice 'Stock recalculado. Libros con diferencias corregidas: % (ver correcciones_stock_008)', n;
end;
$$;

drop trigger if exists trigger_proteger_stock_libro on public.libros;
create trigger trigger_proteger_stock_libro before insert or update on public.libros
for each row execute function public.proteger_stock_libro();

-- Verificación (correr aparte):
-- select (select count(*) from libros) as libros,
--        (select count(*) from ejemplares) as ejemplares,
--        (select coalesce(sum(cantidad_total), 0) from libros) as suma_total,
--        (select count(*) from prestamos where estado <> 'devuelto' and ejemplar_id is null) as prestamos_sin_ejemplar,
--        (select count(*) from correcciones_stock_008) as correcciones;
