-- Spec 008 fase D: recursos digitales solo para socios, URL protegida, socios y reporte (CA6, CA6b).
\set ON_ERROR_STOP 1

insert into auth.users (id, email) values
  ('d4444444-0008-0000-0000-000000000004', 'Socia@Ejemplo.com'),
  ('d5555555-0008-0000-0000-000000000005', 'ajeno@ejemplo.com')
on conflict do nothing;

\echo '== 008 D: privilegios de columna =='
do $$
begin
  if has_column_privilege('anon', 'public.recursos_digitales', 'url', 'select')
     or has_column_privilege('authenticated', 'public.recursos_digitales', 'url', 'select') then
    raise exception 'FALLA R25: url legible con select';
  end if;
end $$;

\echo '== 008 D: admin A carga un recurso y gestiona socios =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
  o uuid := (select obra_id from libros where biblioteca_id = b and obra_id is not null limit 1);
  r uuid;
begin
  insert into recursos_digitales (biblioteca_id, obra_id, url, formato, licencia)
  values (b, o, 'https://drive.google.com/file/d/abc', 'pelicula', 'Con permiso');
  select id into r from recursos_digitales where biblioteca_id = b;
  begin
    insert into recursos_digitales (biblioteca_id, obra_id, url, formato) values (b, o, 'http://inseguro.com', 'sitio');
    raise exception 'FALLA R25: aceptó http://';
  exception when check_violation then null;
  end;
  if url_recurso(r) <> 'https://drive.google.com/file/d/abc' then raise exception 'FALLA url_recurso admin'; end if;
  if (select aperturas from recursos_digitales where id = r) <> 0 then raise exception 'FALLA: url_recurso contó apertura'; end if;
  update recursos_digitales set estado_enlace = 'roto', revisado_en = current_date where id = r;

  if asignar_socio(b, ' socia@ejemplo.COM ') <> 'alta' then raise exception 'FALLA R24b: alta'; end if;
  if asignar_socio(b, 'socia@ejemplo.com') <> 'ya_socio' then raise exception 'FALLA R24b: repetido'; end if;
  if asignar_socio(b, 'bibliotecamarianomoreno9@gmail.com') <> 'ya_miembro' then raise exception 'FALLA R24b: admin como socio'; end if;
  begin
    perform asignar_socio(b, 'nadie@ejemplo.com');
    raise exception 'FALLA: socio sin cuenta';
  exception when no_data_found then null;
  end;
  if (select count(*) from emails_socios(b) where email = 'Socia@Ejemplo.com') <> 1 then raise exception 'FALLA R24c: socia no listada'; end if;
  raise notice 'OK admin A: recurso, url_recurso, socios';
end $$;
commit;

\echo '== 008 D: visitante (CA6) =='
begin;
set local role anon;
set local request.jwt.claims = '{}';  -- sin sesión (el stub no acepta el valor vacío)
do $$
begin
  if (select count(*) from recursos_digitales) <> 1 then raise exception 'FALLA CA6: el visitante no ve la ficha'; end if;
  begin
    perform url from recursos_digitales;
    raise exception 'FALLA CA6: anon leyó url';
  exception when insufficient_privilege then null;
  end;
  begin
    perform abrir_recurso((select id from recursos_digitales limit 1));
    raise exception 'FALLA CA6: anon abrió';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK visitante: ficha sin URL, no abre';
end $$;
commit;

\echo '== 008 D: socio abre; cuenta sin membresía no =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4444444-0008-0000-0000-000000000004"}';
do $$
declare r uuid := (select id from recursos_digitales limit 1);
begin
  begin
    perform url from recursos_digitales;
    raise exception 'FALLA CA6: socio leyó url con select';
  exception when insufficient_privilege then null;
  end;
  if abrir_recurso(r) not like 'https://%' then raise exception 'FALLA CA6: socio no abre'; end if;
  if (select aperturas from recursos_digitales where id = r) <> 1 then raise exception 'FALLA R27: aperturas'; end if;
  if (select count(*) from mis_membresias() where rol = 'socio') <> 1 then raise exception 'FALLA: socio sin membresía'; end if;
  begin
    perform url_recurso(r);
    raise exception 'FALLA: socio usó url_recurso';
  exception when insufficient_privilege then null;
  end;
  begin
    update recursos_digitales set url = 'https://otro.com' where id = r;
    if found then raise exception 'FALLA: socio editó'; end if;
  end;
  raise notice 'OK socio';
end $$;
commit;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d5555555-0008-0000-0000-000000000005"}';
do $$
begin
  begin
    perform abrir_recurso((select id from recursos_digitales limit 1));
    raise exception 'FALLA CA6: cuenta sin membresía abrió';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK cuenta sin membresía';
end $$;
commit;

\echo '== 008 D: baja de socio y reporte por fecha (CA6b) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare b uuid := (select id from bibliotecas where slug = 'mariano-moreno');
begin
  perform quitar_socio(b, 'socia@ejemplo.com');
  if exists (select 1 from emails_socios(b) where email = 'Socia@Ejemplo.com') then raise exception 'FALLA: baja sigue activa'; end if;
  if (select count(*) from emails_socios(b, current_date) where email = 'Socia@Ejemplo.com' and baja_en is not null) <> 1 then
    raise exception 'FALLA CA6b: la baja no aparece en el reporte por fecha';
  end if;
  if exists (select 1 from emails_socios(b, current_date + 1)) then raise exception 'FALLA CA6b: reporte futuro no vacío'; end if;
  begin
    perform quitar_socio(b, 'bibliotecamarianomoreno9@gmail.com');
    raise exception 'FALLA: quitó a un admin';
  exception when no_data_found then null;
  end;
  if asignar_socio(b, 'socia@ejemplo.com') <> 'reactivado' then raise exception 'FALLA: reactivación'; end if;
  perform quitar_socio(b, 'socia@ejemplo.com');
  raise notice 'OK baja y reporte';
end $$;
commit;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4444444-0008-0000-0000-000000000004"}';
do $$
begin
  if exists (select 1 from mis_membresias()) then raise exception 'FALLA: la baja sigue en mis_membresias'; end if;
  begin
    perform abrir_recurso((select id from recursos_digitales limit 1));
    raise exception 'FALLA: socio dado de baja abrió';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK socio dado de baja';
end $$;
commit;

\echo '== 008 D: aislación (admin B) =='
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
declare a uuid := (select id from bibliotecas where slug = 'mariano-moreno');
begin
  begin
    perform emails_socios(a);
    raise exception 'FALLA CA6b: B leyó emails de A';
  exception when insufficient_privilege then null;
  end;
  begin
    perform asignar_socio(a, 'ajeno@ejemplo.com');
    raise exception 'FALLA: B dio de alta en A';
  exception when insufficient_privilege then null;
  end;
  begin
    perform url_recurso((select id from recursos_digitales limit 1));
    raise exception 'FALLA: B leyó URL de A';
  exception when insufficient_privilege then null;
  end;
  update recursos_digitales set activo = false;
  if found then raise exception 'FALLA: B desactivó recursos de A'; end if;
  raise notice 'OK aislación B';
end $$;
commit;
