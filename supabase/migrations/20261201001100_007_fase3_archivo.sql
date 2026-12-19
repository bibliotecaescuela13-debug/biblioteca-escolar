-- Spec 007 T4: archivar las tablas del formato anterior (año 2026) como solo lectura.
-- Idempotente. Aplicar DESPUÉS de 007-fase1 y JUSTO ANTES de publicar la versión de la app
-- que ya no usa las pantallas viejas (Impresión/Video/Lectura "anterior").
--
--   servicios_impresion → archivo_2026_impresion
--   servicios_video     → archivo_2026_video
--   actividades_lectura → archivo_2026_lectura
--   asistencia_lectura  → archivo_2026_asistencia
--
-- Qué cambia:
--   * Solo lectura: se quitan las políticas de escritura y los permisos insert/update/delete,
--     y un trigger rechaza cualquier escritura (R3, CA7).
--   * Se quitan las FKs hacia usuarios (eran ON DELETE CASCADE): borrar una persona ya no
--     borra la historia. El archivo conserva usuario_nombre (foto histórica del dato).
--   * El admin de cada biblioteca sigue leyendo SOLO lo suyo (es_admin_de).

create or replace function public.archivo_solo_lectura()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'El archivo 2026 es de solo lectura' using errcode = 'insufficient_privilege';
end;
$$;

do $$
declare
  par text[];
  t text;
  r record;
begin
  foreach par slice 1 in array array[
    array['servicios_impresion', 'archivo_2026_impresion'],
    array['servicios_video',     'archivo_2026_video'],
    array['actividades_lectura', 'archivo_2026_lectura'],
    array['asistencia_lectura',  'archivo_2026_asistencia']
  ] loop
    if to_regclass('public.' || par[1]) is not null and to_regclass('public.' || par[2]) is null then
      execute format('alter table public.%I rename to %I', par[1], par[2]);
    end if;
    t := par[2];
    if to_regclass('public.' || t) is null then
      raise exception 'Falta la tabla % (¿se aplicó el esquema base?)', t;
    end if;

    -- FKs hacia usuarios: fuera (el archivo no depende de que la persona siga existiendo).
    for r in select conname from pg_constraint
             where conrelid = format('public.%I', t)::regclass and contype = 'f'
               and confrelid = 'public.usuarios'::regclass loop
      execute format('alter table public.%I drop constraint %I', t, r.conname);
    end loop;

    -- Políticas: solo lectura para el admin de la biblioteca.
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Archivo: lectura del admin" on public.%I for select to authenticated using (public.es_admin_de(biblioteca_id))', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);

    execute format('drop trigger if exists trigger_archivo_solo_lectura on public.%I', t);
    execute format(
      'create trigger trigger_archivo_solo_lectura before insert or update or delete on public.%I
       for each row execute function public.archivo_solo_lectura()', t);
  end loop;
end;
$$;

-- Verificación (correr aparte):
-- select tablename, count(*) filter (where cmd = 'SELECT') as lectura, count(*) as politicas
-- from pg_policies where tablename like 'archivo_2026_%' group by tablename;
-- select 'impresion', count(*) from archivo_2026_impresion union all select 'video', count(*) from archivo_2026_video
-- union all select 'lectura', count(*) from archivo_2026_lectura union all select 'asistencia', count(*) from archivo_2026_asistencia;
