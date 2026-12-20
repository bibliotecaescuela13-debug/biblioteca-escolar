-- Spec 013 — Portal de la Red de Bibliotecas Escolares. Idempotente.
--   1. bibliotecas.departamento (opcional, para la escala regional: R5).
--   2. red: una sola fila con los textos del portal (R4), pública para leer, editable por el super admin.

begin;

alter table public.bibliotecas add column if not exists departamento text;

create table if not exists public.red (
  id boolean primary key default true check (id),  -- truco de fila única: solo puede existir id = true
  nombre text not null default 'Red de Bibliotecas Escolares',
  presentacion text,
  contacto text,
  actualizado_en timestamptz not null default now()
);
insert into public.red (id, presentacion)
values (true, 'Catálogos, préstamos y lectura de las bibliotecas escolares de la región.')
on conflict (id) do nothing;

alter table public.red enable row level security;
drop policy if exists "Red publica" on public.red;
create policy "Red publica" on public.red for select to anon, authenticated using (true);
drop policy if exists "Superadmin edita la red" on public.red;
create policy "Superadmin edita la red" on public.red for update to authenticated
  using (public.es_superadmin()) with check (public.es_superadmin());

revoke all on public.red from anon, authenticated;
grant select on public.red to anon, authenticated;
grant update (nombre, presentacion, contacto, actualizado_en) on public.red to authenticated;

commit;

-- Verificación: debe dar 1 fila y true.
--   select nombre, (select count(*) from information_schema.columns
--     where table_name = 'bibliotecas' and column_name = 'departamento') = 1 as departamento
--   from public.red;
