-- Simula lo mínimo de Supabase (roles anon/authenticated, auth.users, auth.uid(), auth.jwt()).
-- Solo para pruebas locales: NO correr en Supabase.
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; create role authenticated nologin; end if; end $$;
create schema auth;
create schema if not exists extensions;  -- en Supabase ya existe
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub','')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),'')::jsonb, '{}'::jsonb) $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
insert into auth.users (id, email) values
 ('11111111-1111-1111-1111-111111111111','bibliotecamarianomoreno9@gmail.com'),
 ('22222222-2222-2222-2222-222222222222','otro@ejemplo.com');
