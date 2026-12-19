-- Corrección de la spec 008 fase C: agregar_ejemplares() sin lote ni detalle fallaba con
-- 'record "l" is not assigned yet' (se leía l.donante aunque no hubiera lote). Idempotente.

begin;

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
  v_donante text;  -- texto simple: siempre está asignado (null si no hay lote)
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 200 then
    raise exception 'La cantidad de ejemplares debe estar entre 1 y 200' using errcode = 'check_violation';
  end if;
  select biblioteca_id into b from public.libros where id = p_libro;  -- RLS: solo libros visibles
  if b is null then raise exception 'Libro inexistente' using errcode = 'foreign_key_violation'; end if;
  if p_lote is not null then
    select donante into v_donante from public.lotes where id = p_lote and biblioteca_id = b;
    if not found then raise exception 'Lote inexistente en esta biblioteca' using errcode = 'foreign_key_violation'; end if;
  end if;
  return query
  insert into public.ejemplares (biblioteca_id, libro_id, procedencia, procedencia_detalle, fecha_ingreso, lote_id)
  select b, p_libro,
         case when p_lote is null then p_procedencia else 'donacion' end,
         coalesce(nullif(trim(p_detalle), ''), v_donante),
         coalesce(p_fecha, current_date),
         p_lote
  from generate_series(1, p_cantidad)
  returning inventario;
end;
$$;
revoke all on function public.agregar_ejemplares(uuid, integer, text, text, date, uuid) from public;
grant execute on function public.agregar_ejemplares(uuid, integer, text, text, date, uuid) to authenticated;

commit;

-- Verificación: debe dar true.
--   select prosrc not like '%l.donante%' from pg_proc where proname = 'agregar_ejemplares';
