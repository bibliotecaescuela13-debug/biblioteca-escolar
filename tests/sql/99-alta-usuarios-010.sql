-- Spec 010: ninguna función vieja bloquea el alta de cuentas nuevas.
\set ON_ERROR_STOP 1
do $$
begin
  if exists (select 1 from pg_proc where proname = 'handle_new_user') then
    raise exception 'FALLA: sigue existiendo handle_new_user';
  end if;
  insert into auth.users (id, email) values ('d7777777-0010-0000-0000-000000000007', 'alta-libre@ejemplo.com');
  delete from auth.users where id = 'd7777777-0010-0000-0000-000000000007';
  raise notice 'OK 010 alta de cuenta sin trigger viejo';
end $$;
