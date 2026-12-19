-- La vista vista_prestamos_activos (supabase/migrations/20261201000200_libros_prestamos.sql) se ejecuta con los permisos
-- de su creador (SECURITY DEFINER por defecto en Postgres), así que IGNORA el RLS de
-- prestamos y usuarios: cualquiera con la anon key podía leer nombre, teléfono y email de
-- quienes tienen préstamos. Aviso "Security Definer View" del Advisor de Supabase.
-- Idempotente. La app no usa esta vista.

begin;

alter view if exists public.vista_prestamos_activos set (security_invoker = true);

revoke all on public.vista_prestamos_activos from anon;

commit;
