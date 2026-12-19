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
$P -f tests/sql/00-stub-supabase.sql
for f in supabase-schema.sql supabase-libros-schema.sql supabase-migration-security-loans.sql \
         supabase-migration-roles.sql supabase-migration-vista-segura.sql; do
  $P -f "$f" 2>&1 | grep -v NOTICE || true
done
$P -f tests/sql/10-datos-ejemplo.sql
$P -f supabase-migration-006-fase1-expandir.sql 2>&1 | grep -v NOTICE || true
$P -f supabase-migration-006-fase1-expandir.sql 2>&1 | grep -v NOTICE || true   # idempotencia
$P -f tests/sql/20-verificar-fase1.sql
psql -q -d $DB -f tests/sql/30-flujos-app.sql   # el ERROR de RLS en "OTRA CUENTA" es esperado

# Fase 2: políticas por biblioteca + test de aislación (se detiene ante la primera FALLA).
$P -f supabase-migration-006-fase2-politicas.sql 2>&1 | grep -v NOTICE || true
$P -f supabase-migration-006-fase2-politicas.sql 2>&1 | grep -v NOTICE || true   # idempotencia
$P -f tests/sql/40-aislacion-fase2.sql
$P -f supabase-migration-006-fase3-recursos.sql
$P -f supabase-migration-006-fase3-recursos.sql   # idempotencia
$P -tAc "select case when jsonb_array_length(recursos) = 3 then 'OK fase3: 3 recursos' else 'FALLA fase3' end from bibliotecas where slug = 'mariano-moreno'"

# Fase 3c: funciones del panel de super admin.
$P -f supabase-migration-006-fase3c-superadmin.sql
$P -f supabase-migration-006-fase3c-superadmin.sql   # idempotencia
$P -f tests/sql/50-superadmin-fase3c.sql

# Spec 007 fase 1: esquema de servicios, reservas e impresión.
$P -f supabase-migration-007-fase1-esquema.sql 2>&1 | grep -v NOTICE || true
$P -f supabase-migration-007-fase1-esquema.sql 2>&1 | grep -v NOTICE || true   # idempotencia
$P -f tests/sql/60-servicios-007.sql

# Spec 007 T4: archivo 2026 de solo lectura.
$P -f supabase-migration-007-fase3-archivo.sql 2>&1 | grep -v NOTICE || true
$P -f supabase-migration-007-fase3-archivo.sql 2>&1 | grep -v NOTICE || true   # idempotencia
$P -f tests/sql/70-archivo-007.sql

# Spec 006 fase 4: contraer (sin roles, mi_rol, is_library_admin ni defaults).
$P -f supabase-migration-006-fase4-contraer.sql 2>&1 | grep -v NOTICE || true
$P -f supabase-migration-006-fase4-contraer.sql 2>&1 | grep -v NOTICE || true   # idempotencia
$P -f tests/sql/80-contraer-fase4.sql
