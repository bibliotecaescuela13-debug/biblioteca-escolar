-- Spec 010 (corrección): quita el trigger viejo de alta de usuarios.
--
-- En producción existía `public.handle_new_user()` (resto de una plantilla, nunca estuvo en el repo)
-- colgada de un trigger en auth.users. Insertaba en `usuarios (id, nombre_completo, rol)`,
-- columnas que ya no existen: toda cuenta nueva fallaba con "Database error saving new user".
-- Los roles salen de `membresias` (spec 006) y las invitaciones de `aplicar_invitaciones` (spec 010).
--
-- Idempotente: borra cualquier trigger de auth.users que llame a handle_new_user y la función.

begin;

do $$
declare t record;
begin
  for t in
    select tg.tgname
    from pg_trigger tg
    join pg_proc p on p.oid = tg.tgfoid
    where tg.tgrelid = 'auth.users'::regclass
      and not tg.tgisinternal
      and p.proname = 'handle_new_user'
  loop
    execute format('drop trigger if exists %I on auth.users', t.tgname);
    raise notice 'Trigger quitado: %', t.tgname;
  end loop;
end $$;

drop function if exists public.handle_new_user();

commit;

-- Verificación: debe listar solo `aplicar_invitaciones`.
--   select t.tgname from pg_trigger t
--   where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal;
