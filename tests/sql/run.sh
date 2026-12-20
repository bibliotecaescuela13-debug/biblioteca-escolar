#!/usr/bin/env bash
# Prueba local de las migraciones SQL contra un Postgres desechable (NO Supabase).
# Uso: PGHOST=/ruta/socket PGPORT=5432 PGUSER=postgres tests/sql/run.sh
# Recrea la base "biblioteca_test", aplica el esquema y las migraciones en orden,
# corre la fase 1 dos veces (idempotencia) y muestra verificaciones y flujos de la app.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=biblioteca_test
psql -q -v ON_ERROR_STOP=1 -c "drop database if exists $DB" -c "create database $DB"
P="psql -q -v ON_ERROR_STOP=1 -d $DB"

# Aplica un archivo ocultando los NOTICE, pero falla si psql falla (antes el "|| true" lo tapaba).
aplicar() {
  local salida
  if ! salida=$($P -f "$1" 2>&1); then echo "$salida"; echo "FALLA aplicando $1"; exit 1; fi
  echo "$salida" | grep -v NOTICE || true
}

# R1 (spec 005): el esquema se recrea desde cero aplicando supabase/migrations/*.sql en orden.
LIMPIA=biblioteca_limpia
psql -q -v ON_ERROR_STOP=1 -c "drop database if exists $LIMPIA" -c "create database $LIMPIA"
psql -q -v ON_ERROR_STOP=1 -d $LIMPIA -f tests/sql/00-stub-supabase.sql
for f in supabase/migrations/*.sql; do
  if ! salida=$(psql -q -v ON_ERROR_STOP=1 -d $LIMPIA -f "$f" 2>&1); then echo "$salida"; echo "FALLA R1 en $f"; exit 1; fi
done
echo "OK R1: esquema recreado desde cero ($(ls supabase/migrations/*.sql | wc -l) migraciones)"
psql -q -c "drop database $LIMPIA"
$P -f tests/sql/00-stub-supabase.sql
for f in supabase/migrations/20261201000100_esquema_base.sql supabase/migrations/20261201000200_libros_prestamos.sql supabase/migrations/20261201000300_seguridad_prestamos.sql \
         supabase/migrations/20261201000400_roles_003.sql supabase/migrations/20261201000500_vista_segura.sql; do
  aplicar "$f"
done
$P -f tests/sql/10-datos-ejemplo.sql
aplicar supabase/migrations/20261201000600_006_fase1_expandir.sql
aplicar supabase/migrations/20261201000600_006_fase1_expandir.sql   # idempotencia
$P -f tests/sql/20-verificar-fase1.sql
psql -q -d $DB -f tests/sql/30-flujos-app.sql   # el ERROR de RLS en "OTRA CUENTA" es esperado

# Fase 2: políticas por biblioteca + test de aislación (se detiene ante la primera FALLA).
aplicar supabase/migrations/20261201000700_006_fase2_politicas.sql
aplicar supabase/migrations/20261201000700_006_fase2_politicas.sql   # idempotencia
$P -f tests/sql/40-aislacion-fase2.sql
$P -f supabase/migrations/20261201000800_006_fase3_recursos.sql
$P -f supabase/migrations/20261201000800_006_fase3_recursos.sql   # idempotencia
$P -tAc "select case when jsonb_array_length(recursos) = 3 then 'OK fase3: 3 recursos' else 'FALLA fase3' end from bibliotecas where slug = 'mariano-moreno'"

# Fase 3c: funciones del panel de super admin.
$P -f supabase/migrations/20261201000900_006_fase3c_superadmin.sql
$P -f supabase/migrations/20261201000900_006_fase3c_superadmin.sql   # idempotencia
$P -f tests/sql/50-superadmin-fase3c.sql

# Spec 007 fase 1: esquema de servicios, reservas e impresión.
aplicar supabase/migrations/20261201001000_007_fase1_esquema.sql
aplicar supabase/migrations/20261201001000_007_fase1_esquema.sql   # idempotencia
$P -f tests/sql/60-servicios-007.sql

# Spec 007 T4: archivo 2026 de solo lectura.
aplicar supabase/migrations/20261201001100_007_fase3_archivo.sql
aplicar supabase/migrations/20261201001100_007_fase3_archivo.sql   # idempotencia
$P -f tests/sql/70-archivo-007.sql

# Spec 006 fase 4: contraer (sin roles, mi_rol, is_library_admin ni defaults).
aplicar supabase/migrations/20261201001200_006_fase4_contraer.sql
aplicar supabase/migrations/20261201001200_006_fase4_contraer.sql   # idempotencia
$P -f tests/sql/80-contraer-fase4.sql


# Spec 008 fase A: ejemplares, CDU y stock desde los hechos.
aplicar supabase/migrations/20261201001300_008_faseA_catalogacion.sql
aplicar supabase/migrations/20261201001300_008_faseA_catalogacion.sql   # idempotencia
$P -f tests/sql/90-catalogacion-008.sql

# Spec 008 fase D: recursos digitales para socios, URL protegida, reporte de emails.
aplicar supabase/migrations/20261201001400_008_faseD_digitales.sql
aplicar supabase/migrations/20261201001400_008_faseD_digitales.sql   # idempotencia
$P -f tests/sql/95-digitales-008.sql

# Spec 008 fase C: lotes, recuento de inventario y faltantes.
aplicar supabase/migrations/20261201001500_008_faseC_inventario.sql
aplicar supabase/migrations/20261201001500_008_faseC_inventario.sql   # idempotencia
$P -f tests/sql/97-inventario-008.sql

# Spec 010: invitaciones pendientes.
aplicar supabase/migrations/20261201001600_010_invitaciones.sql
aplicar supabase/migrations/20261201001600_010_invitaciones.sql   # idempotencia
$P -f tests/sql/98-invitaciones-010.sql

# Spec 010 (corrección): simula el trigger viejo de producción y verifica que la migración lo quite.
$P -c "create function public.handle_new_user() returns trigger language plpgsql as \$\$ begin insert into public.usuarios (id, nombre_completo, rol) values (new.id, new.email, 'Estudiante'); return new; end \$\$;
       create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();"
aplicar supabase/migrations/20261201001700_010_quitar_handle_new_user.sql
aplicar supabase/migrations/20261201001700_010_quitar_handle_new_user.sql   # idempotencia
$P -f tests/sql/99-alta-usuarios-010.sql

# Corrección 008 C: agregar_ejemplares sin lote ni detalle.
aplicar supabase/migrations/20261201001800_008_fix_agregar_ejemplares.sql
aplicar supabase/migrations/20261201001800_008_fix_agregar_ejemplares.sql   # idempotencia
$P -f tests/sql/99b-agregar-ejemplares-sin-lote.sql

# Spec 013: portal de la red.
aplicar supabase/migrations/20261201001900_013_portal_red.sql
aplicar supabase/migrations/20261201001900_013_portal_red.sql   # idempotencia
$P -f tests/sql/99c-portal-red-013.sql

echo "== TODAS LAS PRUEBAS SQL PASARON =="
