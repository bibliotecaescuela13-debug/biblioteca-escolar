-- Spec 008 fase C: lotes de donación, recuento de inventario y faltantes (R16, R19).
-- Idempotente. Aplicar en el SQL Editor de Supabase.

begin;

------------------------------------------------------------------------------------------
-- 1. Lotes de donación (R16)
------------------------------------------------------------------------------------------

create table if not exists public.lotes (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas (id) on delete restrict,
  donante text not null check (trim(donante) <> ''),
  fecha date not null default current_date,
  observaciones text,
  created_at timestamptz not null default now(),
  unique (id, biblioteca_id)
);
alter table public.lotes enable row level security;
drop policy if exists "Admin gestiona lotes" on public.lotes;
create policy "Admin gestiona lotes" on public.lotes for all to authenticated
  using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id));

alter table public.ejemplares add column if not exists lote_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ejemplares_lote_misma_biblioteca') then
    alter table public.ejemplares add constraint ejemplares_lote_misma_biblioteca
      foreign key (lote_id, biblioteca_id) references public.lotes (id, biblioteca_id) on delete restrict;
  end if;
end;
$$;
create index if not exists ejemplares_lote on public.ejemplares (lote_id) where lote_id is not null;

-- agregar_ejemplares con lote opcional: un ejemplar de un lote es una donación del donante del lote.
drop function if exists public.agregar_ejemplares(uuid, integer, text, text, date);
create or replace function public.agregar_ejemplares(
  p_libro uuid, p_cantidad integer, p_procedencia text default 'compra',
  p_detalle text default null, p_fecha date default current_date, p_lote uuid default null
)
returns setof integer
language plpgsql
set search_path = public
as $$
declare
  b uuid;
  l record;
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 200 then
    raise exception 'La cantidad de ejemplares debe estar entre 1 y 200' using errcode = 'check_violation';
  end if;
  select biblioteca_id into b from public.libros where id = p_libro;  -- RLS: solo libros visibles
  if b is null then raise exception 'Libro inexistente' using errcode = 'foreign_key_violation'; end if;
  if p_lote is not null then
    select donante, fecha into l from public.lotes where id = p_lote and biblioteca_id = b;
    if not found then raise exception 'Lote inexistente en esta biblioteca' using errcode = 'foreign_key_violation'; end if;
  end if;
  return query
  insert into public.ejemplares (biblioteca_id, libro_id, procedencia, procedencia_detalle, fecha_ingreso, lote_id)
  select b, p_libro,
         case when p_lote is null then p_procedencia else 'donacion' end,
         coalesce(nullif(trim(p_detalle), ''), l.donante),
         coalesce(p_fecha, current_date),
         p_lote
  from generate_series(1, p_cantidad)
  returning inventario;
end;
$$;
revoke all on function public.agregar_ejemplares(uuid, integer, text, text, date, uuid) from public;
grant execute on function public.agregar_ejemplares(uuid, integer, text, text, date, uuid) to authenticated;

------------------------------------------------------------------------------------------
-- 2. Recuento de inventario (R19): lo escaneado en el estante contra lo que debería estar
------------------------------------------------------------------------------------------

create table if not exists public.recuentos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas (id) on delete restrict,
  nota text,
  iniciado_en timestamptz not null default now(),
  cerrado_en timestamptz,
  unique (id, biblioteca_id)
);
-- Un solo recuento abierto por biblioteca.
create unique index if not exists recuentos_uno_abierto on public.recuentos (biblioteca_id) where cerrado_en is null;

create table if not exists public.recuento_items (
  recuento_id uuid not null,
  ejemplar_id uuid not null,
  biblioteca_id uuid not null,
  escaneado_en timestamptz not null default now(),
  primary key (recuento_id, ejemplar_id),
  foreign key (recuento_id, biblioteca_id) references public.recuentos (id, biblioteca_id) on delete cascade,
  foreign key (ejemplar_id, biblioteca_id) references public.ejemplares (id, biblioteca_id) on delete restrict
);

alter table public.recuentos enable row level security;
alter table public.recuento_items enable row level security;
drop policy if exists "Admin gestiona recuentos" on public.recuentos;
create policy "Admin gestiona recuentos" on public.recuentos for all to authenticated
  using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id));
drop policy if exists "Admin gestiona items de recuento" on public.recuento_items;
create policy "Admin gestiona items de recuento" on public.recuento_items for all to authenticated
  using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id));

-- Un recuento cerrado no cambia: ni sus ítems ni se reabre.
create or replace function public.proteger_recuento_cerrado()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.cerrado_en is not null then
    raise exception 'El recuento está cerrado' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create or replace function public.proteger_items_recuento_cerrado()
returns trigger
language plpgsql
set search_path = public
as $$
declare r uuid;
begin
  r := case when tg_op = 'DELETE' then old.recuento_id else new.recuento_id end;
  if exists (select 1 from public.recuentos where id = r and cerrado_en is not null) then
    raise exception 'El recuento está cerrado' using errcode = 'check_violation';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
drop trigger if exists trigger_recuento_cerrado on public.recuentos;
create trigger trigger_recuento_cerrado before update on public.recuentos
for each row execute function public.proteger_recuento_cerrado();
drop trigger if exists trigger_recuento_items_cerrado on public.recuento_items;
create trigger trigger_recuento_items_cerrado before insert or delete on public.recuento_items
for each row execute function public.proteger_items_recuento_cerrado();

-- Faltantes (CA8): ejemplares sin baja, sin préstamo abierto y no escaneados en el recuento.
-- security invoker: el RLS de quien llama decide qué ve (solo el admin de esa biblioteca).
create or replace function public.faltantes_recuento(p_recuento uuid)
returns table (ejemplar_id uuid, inventario integer, inventario_anterior text, libro_id uuid, titulo text, autor text, signatura text)
language sql
stable
set search_path = public
as $$
  select e.id, e.inventario, e.inventario_anterior, l.id, l.titulo, l.autor, l.signatura
  from public.recuentos r
  join public.ejemplares e on e.biblioteca_id = r.biblioteca_id
  join public.libros l on l.id = e.libro_id
  where r.id = p_recuento
    and e.baja_fecha is null
    and e.fecha_ingreso <= r.iniciado_en::date
    and not exists (select 1 from public.recuento_items i where i.recuento_id = r.id and i.ejemplar_id = e.id)
    and not exists (select 1 from public.prestamos p where p.ejemplar_id = e.id and p.estado <> 'devuelto')
  order by e.inventario;
$$;
revoke all on function public.faltantes_recuento(uuid) from public;
grant execute on function public.faltantes_recuento(uuid) to authenticated;

commit;

-- Verificación (correr aparte):
-- select (select count(*) from lotes) as lotes,
--        (select count(*) from recuentos) as recuentos,
--        (select count(*) from pg_proc where proname = 'agregar_ejemplares') as versiones_agregar;
-- Esperado: 0, 0, 1.
