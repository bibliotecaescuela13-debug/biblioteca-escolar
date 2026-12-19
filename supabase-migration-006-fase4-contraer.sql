-- Spec 006 fase 4 (T9): contraer. Quita los andamios de la transición a multi-biblioteca:
--   * el default biblioteca_por_defecto() de las columnas biblioteca_id (R7: toda alta
--     debe decir a qué biblioteca pertenece; la app ya lo envía siempre);
--   * is_library_admin() y mi_rol() (la app usa mis_membresias() desde la fase 3);
--   * la tabla roles (desde la fase 2 la única fuente de roles es membresias).
-- Idempotente. Antes de borrar, verifica que nada dependa de lo que se borra: si algo
-- depende, aborta sin cambiar nada (todo el archivo corre en una transacción del editor).

-- 1. Reemplazo con nombre explícito: "admin de al menos una biblioteca activa".
create or replace function public.es_admin_de_alguna()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.membresias m
    join public.bibliotecas b on b.id = m.biblioteca_id
    where m.user_id = auth.uid() and m.rol = 'admin' and b.activa
  );
$$;
revoke all on function public.es_admin_de_alguna() from public;
grant execute on function public.es_admin_de_alguna() to authenticated;

create or replace function public.puede_editar_obra(o uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_superadmin()
    or (
      public.es_admin_de_alguna()
      and not exists (
        select 1 from public.libros l
        where l.obra_id = o and not public.es_admin_de(l.biblioteca_id)
      )
    );
$$;

drop policy if exists "Admins crean obras" on public.obras;
create policy "Admins crean obras"
on public.obras for insert
to authenticated
with check (public.es_admin_de_alguna() or public.es_superadmin());

do $$
begin
  if to_regclass('public.correcciones_stock_006') is not null then
    drop policy if exists "Admin lee correcciones de stock" on public.correcciones_stock_006;
    create policy "Admin lee correcciones de stock"
    on public.correcciones_stock_006 for select
    to authenticated
    using (public.es_admin_de_alguna() or public.es_superadmin());
  end if;
end;
$$;

-- 2. Controles: nadie se queda sin rol y nada usa lo que se borra.
do $$
declare
  faltan int;
  deps text;
begin
  if to_regclass('public.roles') is not null then
    execute $q$
      select count(*) from public.roles r
      where not exists (select 1 from public.membresias m where m.user_id = r.user_id and m.rol = r.rol)
    $q$ into faltan;
    if faltan > 0 then
      raise exception 'Abortado: % fila(s) de roles sin su membresía equivalente. Revisar antes de borrar roles.', faltan;
    end if;
  end if;

  select string_agg(format('%s.%s (%s)', tablename, policyname, cmd), ', ') into deps
  from pg_policies
  where schemaname = 'public' and tablename <> 'roles'
    and (coalesce(qual, '') ~ '(is_library_admin|mi_rol)\(' or coalesce(with_check, '') ~ '(is_library_admin|mi_rol)\(');
  if deps is not null then
    raise exception 'Abortado: políticas que todavía usan is_library_admin/mi_rol: %', deps;
  end if;

  select string_agg(p.proname, ', ') into deps
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname not in ('is_library_admin', 'mi_rol')
    and (p.prosrc ~ '(is_library_admin|mi_rol)\(' or p.prosrc ~ 'public\.roles\M'
         or p.prosrc ~ 'biblioteca_por_defecto\(');
  if deps is not null then
    raise exception 'Abortado: funciones que todavía usan lo que se borra: %', deps;
  end if;
end;
$$;

-- 3. Sin default: un alta sin biblioteca_id ahora falla (NOT NULL) en lugar de caer en
--    Mariano Moreno por accidente.
do $$
declare r record;
begin
  for r in
    select c.relname as tabla, a.attname as columna
    from pg_attrdef d
    join pg_class c on c.oid = d.adrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where n.nspname = 'public' and pg_get_expr(d.adbin, d.adrelid) like '%biblioteca_por_defecto()%'
  loop
    execute format('alter table public.%I alter column %I drop default', r.tabla, r.columna);
  end loop;
end;
$$;

-- 4. Borrado (sin cascade: si algo no previsto depende, falla y no borra nada).
-- Primero la tabla: sus propias políticas usan is_library_admin().
drop table if exists public.roles;
drop function if exists public.mi_rol();
drop function if exists public.is_library_admin();
drop function if exists public.biblioteca_por_defecto();

-- Verificación (correr aparte; las tres deben dar 0):
-- select (select count(*) from pg_proc where proname in ('is_library_admin','mi_rol','biblioteca_por_defecto')) as funciones,
--        (select count(*) from pg_tables where schemaname = 'public' and tablename = 'roles') as tabla_roles,
--        (select count(*) from pg_attrdef d where pg_get_expr(d.adbin, d.adrelid) like '%biblioteca_por_defecto%') as defaults;
