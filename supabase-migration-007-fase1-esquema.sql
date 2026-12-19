-- Spec 007 — Registro y reserva de servicios. FASE 1: esquema nuevo (T1–T4, sin archivar).
--
-- Solo AGREGA tablas: la app actual sigue usando servicios_impresion / servicios_video /
-- actividades_lectura hasta que las pantallas nuevas las reemplacen (ahí se archivan, fase 2).
-- Idempotente. Requiere la spec 006 aplicada (bibliotecas, es_admin_de, usuarios(id, biblioteca_id)).
--
-- Decisiones de diseño:
--   * Turnos, franjas, espacios, servicios y tarifas son de la biblioteca (no cambian por año).
--   * Grupos, usos, impresiones y pagos son además de un año lectivo (R2).
--   * El saldo de cuenta corriente es por persona y SIN corte anual: una deuda de 2027 sigue
--     siendo deuda en 2028 sin copiar "saldos iniciales" (cumple R5 sin un paso extra al cerrar).
--   * Impresiones y pagos no se borran ni se editan: se anulan con motivo (auditoría mínima).
--   * Todas las FKs entre tablas de datos son compuestas (x_id, biblioteca_id): la base impide
--     mezclar bibliotecas (como en la spec 006, R6).

begin;

create extension if not exists btree_gist with schema extensions;  -- EXCLUDE con uuid (R6)

-- R20b: tope de deuda por biblioteca. 0 = sin cuenta corriente (todo se paga en el momento).
alter table public.bibliotecas
  add column if not exists tope_deuda_docente numeric(10,2) not null default 0;
alter table public.bibliotecas drop constraint if exists bibliotecas_tope_no_negativo;
alter table public.bibliotecas add constraint bibliotecas_tope_no_negativo check (tope_deuda_docente >= 0);

------------------------------------------------------------------------------------------
-- 1. Configuración por biblioteca (T1)
------------------------------------------------------------------------------------------

create table if not exists public.anios_lectivos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete restrict,
  anio integer not null check (anio between 2000 and 2100),
  fecha_inicio date not null,
  fecha_fin date not null,
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  created_at timestamptz not null default now(),
  constraint anios_fechas_validas check (fecha_fin > fecha_inicio),
  unique (biblioteca_id, anio),
  unique (id, biblioteca_id)
);
create unique index if not exists un_anio_abierto
  on public.anios_lectivos (biblioteca_id) where estado = 'abierto';  -- R1

create table if not exists public.turnos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete restrict,
  nombre text not null,
  orden integer not null default 1,
  activo boolean not null default true,
  unique (biblioteca_id, nombre),
  unique (id, biblioteca_id)
);

create table if not exists public.franjas_horarias (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  turno_id uuid not null,
  nombre text not null,
  hora_inicio time not null,
  hora_fin time not null,
  orden integer not null default 1,
  constraint franjas_horas_validas check (hora_fin > hora_inicio),
  constraint franjas_turno_misma_biblioteca foreign key (turno_id, biblioteca_id)
    references public.turnos (id, biblioteca_id) on delete cascade,
  -- R6: sin superposición dentro de un turno ([) permite 8–9 y 9–10).
  constraint franjas_sin_superposicion exclude using gist (
    turno_id with =,
    tsrange('2000-01-01'::date + hora_inicio, '2000-01-01'::date + hora_fin, '[)') with &&
  ),
  unique (id, biblioteca_id)
);

create table if not exists public.espacios (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete restrict,
  nombre text not null,
  activo boolean not null default true,
  unique (biblioteca_id, nombre),
  unique (id, biblioteca_id)
);

create table if not exists public.servicios (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete restrict,
  nombre text not null,
  activo boolean not null default true,  -- R7: se desactivan; borrar falla si tiene usos (FK)
  unique (biblioteca_id, nombre),
  unique (id, biblioteca_id)
);

------------------------------------------------------------------------------------------
-- 2. Grupos y usos (T2)
------------------------------------------------------------------------------------------

create table if not exists public.grupos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  anio_lectivo_id uuid not null,
  tipo text not null default 'grado' check (tipo in ('grado', 'especial', 'contingente_externo')),
  grado text,
  seccion text,
  turno_id uuid,
  nombre text not null,
  docente_id uuid,
  integrantes integer check (integrantes >= 0),
  activo boolean not null default true,
  constraint grupos_anio_misma_biblioteca foreign key (anio_lectivo_id, biblioteca_id)
    references public.anios_lectivos (id, biblioteca_id) on delete restrict,
  constraint grupos_turno_misma_biblioteca foreign key (turno_id, biblioteca_id)
    references public.turnos (id, biblioteca_id) on delete restrict,
  constraint grupos_docente_misma_biblioteca foreign key (docente_id, biblioteca_id)
    references public.usuarios (id, biblioteca_id) on delete restrict,
  unique (anio_lectivo_id, nombre),  -- R9 (el año ya fija la biblioteca)
  unique (id, biblioteca_id)
);

create table if not exists public.usos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  anio_lectivo_id uuid not null,
  fecha date not null,
  franja_id uuid not null,
  espacio_id uuid not null,
  servicio_id uuid not null,
  grupo_id uuid not null,
  docente_id uuid not null,
  asistentes integer check (asistentes >= 0),
  estado text not null default 'reservado' check (estado in ('reservado', 'realizado', 'cancelado', 'ausente')),
  observaciones text,
  created_at timestamptz not null default now(),
  constraint usos_anio_misma_biblioteca foreign key (anio_lectivo_id, biblioteca_id)
    references public.anios_lectivos (id, biblioteca_id) on delete restrict,
  constraint usos_franja_misma_biblioteca foreign key (franja_id, biblioteca_id)
    references public.franjas_horarias (id, biblioteca_id) on delete restrict,
  constraint usos_espacio_misma_biblioteca foreign key (espacio_id, biblioteca_id)
    references public.espacios (id, biblioteca_id) on delete restrict,
  constraint usos_servicio_misma_biblioteca foreign key (servicio_id, biblioteca_id)
    references public.servicios (id, biblioteca_id) on delete restrict,
  constraint usos_grupo_misma_biblioteca foreign key (grupo_id, biblioteca_id)
    references public.grupos (id, biblioteca_id) on delete restrict,
  constraint usos_docente_misma_biblioteca foreign key (docente_id, biblioteca_id)
    references public.usuarios (id, biblioteca_id) on delete restrict
);
-- R13: un grupo por espacio, fecha y franja (las canceladas liberan el lugar).
create unique index if not exists un_espacio_franja
  on public.usos (espacio_id, fecha, franja_id) where estado <> 'cancelado';
create index if not exists idx_usos_agenda on public.usos (biblioteca_id, fecha);

------------------------------------------------------------------------------------------
-- 3. Impresión, tarifas y pagos (T3)
------------------------------------------------------------------------------------------

create table if not exists public.tarifas (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references public.bibliotecas(id) on delete restrict,
  tipo_impresion text not null check (tipo_impresion in ('blanco_negro', 'color')),
  tipo_usuario text not null check (tipo_usuario in ('docente', 'comunidad')),
  precio numeric(10,2) not null check (precio >= 0),
  vigente_desde date not null default current_date,
  unique (biblioteca_id, tipo_impresion, tipo_usuario, vigente_desde),
  unique (id, biblioteca_id)
);

create table if not exists public.impresiones (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  anio_lectivo_id uuid not null,
  fecha date not null default current_date,
  usuario_id uuid not null,
  copias integer not null check (copias > 0),
  tipo_impresion text not null check (tipo_impresion in ('blanco_negro', 'color')),
  -- Los cuatro siguientes los completa la base (trigger): el cliente no decide el precio (R17).
  tarifa_id uuid,
  precio_unitario numeric(10,2) not null default 0,
  importe numeric(10,2) not null default 0,
  a_cuenta boolean not null default false,      -- R18: va a la cuenta corriente (solo docentes)
  sin_cargo boolean not null default false,     -- R20
  motivo_sin_cargo text,
  anulada boolean not null default false,
  motivo_anulacion text,
  created_at timestamptz not null default now(),
  constraint impresiones_motivo_sin_cargo check (not sin_cargo or coalesce(trim(motivo_sin_cargo), '') <> ''),
  constraint impresiones_motivo_anulacion check (not anulada or coalesce(trim(motivo_anulacion), '') <> ''),
  constraint impresiones_sin_cargo_no_a_cuenta check (not (sin_cargo and a_cuenta)),
  constraint impresiones_anio_misma_biblioteca foreign key (anio_lectivo_id, biblioteca_id)
    references public.anios_lectivos (id, biblioteca_id) on delete restrict,
  constraint impresiones_usuario_misma_biblioteca foreign key (usuario_id, biblioteca_id)
    references public.usuarios (id, biblioteca_id) on delete restrict,
  constraint impresiones_tarifa_misma_biblioteca foreign key (tarifa_id, biblioteca_id)
    references public.tarifas (id, biblioteca_id) on delete restrict
);
create index if not exists idx_impresiones_usuario on public.impresiones (usuario_id);

create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  anio_lectivo_id uuid not null,
  usuario_id uuid not null,
  fecha date not null default current_date,
  importe numeric(10,2) not null check (importe > 0),
  medio text not null check (medio in ('efectivo', 'transferencia')),
  anulado boolean not null default false,
  motivo_anulacion text,
  created_at timestamptz not null default now(),
  constraint pagos_motivo_anulacion check (not anulado or coalesce(trim(motivo_anulacion), '') <> ''),
  constraint pagos_anio_misma_biblioteca foreign key (anio_lectivo_id, biblioteca_id)
    references public.anios_lectivos (id, biblioteca_id) on delete restrict,
  constraint pagos_usuario_misma_biblioteca foreign key (usuario_id, biblioteca_id)
    references public.usuarios (id, biblioteca_id) on delete restrict
);
create index if not exists idx_pagos_usuario on public.pagos (usuario_id);

-- Saldo de cuenta corriente: cargos a cuenta no anulados − pagos no anulados (sin corte anual).
create or replace view public.saldos_cuenta_corriente
with (security_invoker = true) as
select u.id as usuario_id, u.biblioteca_id, u.nombre, u.tipo,
  coalesce(c.cargos, 0) as cargos,
  coalesce(p.pagos, 0) as pagos,
  coalesce(c.cargos, 0) - coalesce(p.pagos, 0) as saldo
from public.usuarios u
left join (
  select usuario_id, sum(importe) as cargos from public.impresiones
  where a_cuenta and not anulada group by usuario_id
) c on c.usuario_id = u.id
left join (
  select usuario_id, sum(importe) as pagos from public.pagos
  where not anulado group by usuario_id
) p on p.usuario_id = u.id
where c.cargos is not null or p.pagos is not null;

------------------------------------------------------------------------------------------
-- 4. Reglas en la base (R3, R11, R14, R17, R18, R20b)
------------------------------------------------------------------------------------------

-- R3 + R14: el año debe estar abierto y la fecha dentro de él.
create or replace function public.exigir_anio_abierto(p_anio uuid, p_fecha date)
returns void
language plpgsql
stable
set search_path = public
as $$
declare a public.anios_lectivos;
begin
  select * into a from public.anios_lectivos where id = p_anio;
  if a.estado is distinct from 'abierto' then
    raise exception 'El año lectivo % está cerrado: solo lectura', a.anio using errcode = 'check_violation';
  end if;
  if p_fecha is not null and (p_fecha < a.fecha_inicio or p_fecha > a.fecha_fin) then
    raise exception 'La fecha % está fuera del año lectivo % (% a %)', p_fecha, a.anio, a.fecha_inicio, a.fecha_fin
      using errcode = 'check_violation';
  end if;
end;
$$;

-- R3 para grupos, usos, impresiones y pagos: nada cambia en un año cerrado (ni altas, ni
-- ediciones, ni bajas; tampoco mover una fila hacia o desde un año cerrado).
create or replace function public.bloquear_anio_cerrado()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.exigir_anio_abierto(old.anio_lectivo_id, null);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.exigir_anio_abierto(new.anio_lectivo_id, null);
    return new;
  end if;
  return old;
end;
$$;

-- R11, R14 y coherencia: docente real, fecha dentro del año, grupo del mismo año.
create or replace function public.validar_uso()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform public.exigir_anio_abierto(new.anio_lectivo_id, new.fecha);
  if not exists (select 1 from public.usuarios where id = new.docente_id and tipo = 'docente') then
    raise exception 'El responsable debe ser un docente' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.grupos where id = new.grupo_id and anio_lectivo_id = new.anio_lectivo_id) then
    raise exception 'El grupo no pertenece a ese año lectivo' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- R17, R18, R20, R20b: precio con la tarifa vigente (congelado), comunidad paga en el momento,
-- tope de deuda para docentes. Una vez guardada, solo se puede anular.
create or replace function public.calcular_impresion()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_tipo text;
  v_tarifa public.tarifas;
  v_tope numeric(10,2);
  v_saldo numeric(10,2);
begin
  if tg_op = 'UPDATE' then
    if (new.biblioteca_id, new.anio_lectivo_id, new.fecha, new.usuario_id, new.copias, new.tipo_impresion,
        new.tarifa_id, new.precio_unitario, new.importe, new.a_cuenta, new.sin_cargo, new.motivo_sin_cargo)
       is distinct from
       (old.biblioteca_id, old.anio_lectivo_id, old.fecha, old.usuario_id, old.copias, old.tipo_impresion,
        old.tarifa_id, old.precio_unitario, old.importe, old.a_cuenta, old.sin_cargo, old.motivo_sin_cargo)
       or (old.anulada and not new.anulada) then
      raise exception 'Una impresión registrada no se edita: anulala con un motivo y cargala de nuevo'
        using errcode = 'check_violation';
    end if;
    return new;
  end if;

  perform public.exigir_anio_abierto(new.anio_lectivo_id, new.fecha);
  select case when tipo = 'docente' then 'docente' else 'comunidad' end into v_tipo
  from public.usuarios where id = new.usuario_id;

  if new.a_cuenta and v_tipo <> 'docente' then
    raise exception 'Solo los docentes tienen cuenta corriente: la comunidad paga en el momento'
      using errcode = 'check_violation';
  end if;

  if new.sin_cargo then
    new.tarifa_id := null;
    new.precio_unitario := 0;
    new.importe := 0;
    return new;
  end if;

  select * into v_tarifa from public.tarifas
  where biblioteca_id = new.biblioteca_id and tipo_impresion = new.tipo_impresion
    and tipo_usuario = v_tipo and vigente_desde <= new.fecha
  order by vigente_desde desc limit 1;
  if v_tarifa.id is null then
    raise exception 'No hay tarifa vigente para % / %: cargala en Configuración', new.tipo_impresion, v_tipo
      using errcode = 'check_violation';
  end if;
  new.tarifa_id := v_tarifa.id;
  new.precio_unitario := v_tarifa.precio;
  new.importe := v_tarifa.precio * new.copias;

  if new.a_cuenta then
    select tope_deuda_docente into v_tope from public.bibliotecas where id = new.biblioteca_id;
    select coalesce(saldo, 0) into v_saldo from public.saldos_cuenta_corriente where usuario_id = new.usuario_id;
    v_saldo := coalesce(v_saldo, 0);
    if v_saldo + new.importe > v_tope then
      raise exception 'Supera el tope de deuda: saldo actual $%, esta impresión $%, tope $%. Puede pagarla en el momento.',
        v_saldo, new.importe, v_tope using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- Pagos: tampoco se editan, solo se anulan.
create or replace function public.proteger_pago()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.exigir_anio_abierto(new.anio_lectivo_id, new.fecha);
  elsif (new.biblioteca_id, new.anio_lectivo_id, new.usuario_id, new.fecha, new.importe, new.medio)
        is distinct from (old.biblioteca_id, old.anio_lectivo_id, old.usuario_id, old.fecha, old.importe, old.medio)
        or (old.anulado and not new.anulado) then
    raise exception 'Un pago registrado no se edita: anulalo con un motivo y cargalo de nuevo'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['grupos', 'usos', 'impresiones', 'pagos'] loop
    execute format('drop trigger if exists trigger_bloquear_anio_cerrado on public.%I', t);
    execute format('create trigger trigger_bloquear_anio_cerrado before insert or update or delete on public.%I
                    for each row execute function public.bloquear_anio_cerrado()', t);
  end loop;
end $$;

drop trigger if exists trigger_validar_uso on public.usos;
create trigger trigger_validar_uso before insert or update on public.usos
for each row execute function public.validar_uso();

drop trigger if exists trigger_calcular_impresion on public.impresiones;
create trigger trigger_calcular_impresion before insert or update on public.impresiones
for each row execute function public.calcular_impresion();

drop trigger if exists trigger_proteger_pago on public.pagos;
create trigger trigger_proteger_pago before insert or update on public.pagos
for each row execute function public.proteger_pago();

-- R20b: el admin fija el tope de SU biblioteca sin poder tocar el resto de `bibliotecas`
-- (esa tabla solo la edita el super admin). security definer acotado a un campo.
create or replace function public.fijar_tope_deuda(p_biblioteca uuid, p_tope numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.es_admin_de(p_biblioteca) or public.es_superadmin()) then
    raise exception 'Solo un admin de la biblioteca puede fijar el tope' using errcode = '42501';
  end if;
  update public.bibliotecas set tope_deuda_docente = p_tope where id = p_biblioteca;
end;
$$;
revoke all on function public.fijar_tope_deuda(uuid, numeric) from public;
grant execute on function public.fijar_tope_deuda(uuid, numeric) to authenticated;

------------------------------------------------------------------------------------------
-- 5. RLS: solo admins de la biblioteca (datos de menores y de dinero, Ley 25.326)
------------------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['anios_lectivos', 'turnos', 'franjas_horarias', 'espacios', 'servicios',
                           'tarifas', 'grupos', 'usos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', 'Admin de la biblioteca', t);
    execute format('create policy %I on public.%I for all to authenticated
                    using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id))',
                   'Admin de la biblioteca', t);
  end loop;

  -- Dinero: leer, cargar y anular; nunca borrar (no hay política de delete).
  foreach t in array array['impresiones', 'pagos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', 'Admin lee', t);
    execute format('drop policy if exists %I on public.%I', 'Admin carga', t);
    execute format('drop policy if exists %I on public.%I', 'Admin anula', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.es_admin_de(biblioteca_id))', 'Admin lee', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.es_admin_de(biblioteca_id))', 'Admin carga', t);
    execute format('create policy %I on public.%I for update to authenticated
                    using (public.es_admin_de(biblioteca_id)) with check (public.es_admin_de(biblioteca_id))', 'Admin anula', t);
  end loop;
end $$;

------------------------------------------------------------------------------------------
-- 6. Semilla para Mariano Moreno (T4). Todo editable después desde Configuración.
------------------------------------------------------------------------------------------

do $$
declare
  b uuid := (select id from public.bibliotecas where slug = 'mariano-moreno');
  t_manana uuid;
begin
  if b is null then return; end if;

  -- Fechas provisorias del ciclo 2027 (pregunta abierta 4): se ajustan en Configuración.
  if not exists (select 1 from public.anios_lectivos where biblioteca_id = b) then
    insert into public.anios_lectivos (biblioteca_id, anio, fecha_inicio, fecha_fin)
    values (b, 2027, '2027-03-01', '2027-12-17');
  end if;

  insert into public.turnos (biblioteca_id, nombre, orden) values (b, 'Mañana', 1), (b, 'Tarde', 2)
  on conflict (biblioteca_id, nombre) do nothing;
  select id into t_manana from public.turnos where biblioteca_id = b and nombre = 'Mañana';

  -- 4 módulos de 1 hora entre 8 y 12 (pregunta abierta 2).
  if not exists (select 1 from public.franjas_horarias where turno_id = t_manana) then
    insert into public.franjas_horarias (biblioteca_id, turno_id, nombre, hora_inicio, hora_fin, orden) values
      (b, t_manana, '1ª hora', '08:00', '09:00', 1),
      (b, t_manana, '2ª hora', '09:00', '10:00', 2),
      (b, t_manana, '3ª hora', '10:00', '11:00', 3),
      (b, t_manana, '4ª hora', '11:00', '12:00', 4);
  end if;

  insert into public.espacios (biblioteca_id, nombre) values (b, 'Sala de lectura'), (b, 'Sala de video')
  on conflict (biblioteca_id, nombre) do nothing;
  insert into public.servicios (biblioteca_id, nombre) values (b, 'Lectura'), (b, 'Video'), (b, 'Taller')
  on conflict (biblioteca_id, nombre) do nothing;
  -- Sin tarifas: los precios los define la biblioteca (hasta entonces solo "sin cargo").
end $$;

commit;

-- Verificación (Mariano Moreno): 1 año, 2 turnos, 4 franjas, 2 espacios, 3 servicios.
--   select (select count(*) from anios_lectivos) anios, (select count(*) from turnos) turnos,
--          (select count(*) from franjas_horarias) franjas, (select count(*) from espacios) espacios,
--          (select count(*) from servicios) servicios;
