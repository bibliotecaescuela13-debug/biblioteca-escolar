# Spec 001 — Seguridad RLS e integridad de stock

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada (documentada retroactivamente) |
| Fecha | 2026-12 |
| Requisitos PRD | RF-04, RNF-01, RNF-02, O2, O5 |
| PR / commits | PR #14: `3edd0ee`, `8934eb1`, `6479214`, `41cf19d` |

## 1. Contexto

Las tablas tenían políticas `Enable all access` (cualquiera con la anon key podía leer/escribir datos personales). El stock de libros se ajustaba desde el cliente, con riesgo de condición de carrera (dos préstamos simultáneos del último ejemplar).

## 2. Requisitos (EARS)

- **R1.** El sistema deberá permitir lectura pública (`anon`, `authenticated`) solo de la tabla `libros`.
- **R2.** El sistema deberá permitir escritura en todas las tablas, y lectura de las tablas con datos personales, solo cuando `is_library_admin()` sea verdadero.
- **R3.** Cuando se inserta un préstamo no devuelto, el sistema deberá descontar un ejemplar de forma atómica.
- **R4.** Si no hay ejemplares disponibles, entonces el sistema deberá rechazar el préstamo con error `23514`.
- **R5.** Cuando un préstamo pasa a `devuelto` o se borra, el sistema deberá reponer el ejemplar sin superar `cantidad_total`.
- **R6.** Si se reduce `cantidad_total` por debajo de los ejemplares prestados, entonces el sistema deberá rechazar la edición.

## 3. Diseño

- `supabase-migration-security-loans.sql` (aplicar una vez sobre esquemas existentes).
- Función `public.is_library_admin()` (`security definer`) compara el email del JWT.
- Trigger `trigger_actualizar_disponibilidad` (AFTER en `prestamos`) usa `UPDATE … WHERE cantidad_disponible > 0` + `IF NOT FOUND` → exclusión mutua delegada al motor.
- Trigger `trigger_ajustar_disponibilidad_por_total` (BEFORE en `libros`) recalcula disponibles y `estado`.
- Constraint `libros_disponibilidad_valida` (`NOT VALID`, para no fallar con datos viejos).

## 4. Tareas

- [x] T1 Reemplazar políticas abiertas por políticas de admin.
- [x] T2 Triggers de stock en préstamos y libros.
- [x] T3 Constraint de rango de disponibilidad.
- [x] T4 Frontend: enviar `cantidad_disponible` solo al crear un libro, nunca al editarlo.

## 5. Criterios de aceptación

> Derivados del código; pendientes de verificar contra la base en producción.

- [ ] CA1 Con anon key: `select * from usuarios` devuelve 0 filas; `insert into libros` falla.
- [ ] CA2 Préstamo del último ejemplar → `cantidad_disponible = 0`, `estado = 'prestado'`.
- [ ] CA3 Segundo préstamo del mismo libro → error.

## 6. Deuda pendiente

- Email del admin duplicado en SQL y `src/App.jsx:25` → spec 003.
- `VALIDATE CONSTRAINT libros_disponibilidad_valida` tras sanear datos.
