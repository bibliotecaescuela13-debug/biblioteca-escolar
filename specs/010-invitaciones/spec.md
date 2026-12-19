# Spec 010 — Invitaciones pendientes

- **Estado:** ✅ Completada
- **Prioridad:** Alta
- **Depende de:** 006 (membresías, panel de super admin), 008 fase D (socios)

## 1. Problema

Para asignar un rol (admin, estudiante o socio) hacía falta el `user_id` de `auth.users`. Esa cuenta existe recién después del primer login con Google. Mientras tanto, el super admin recibía "No hay una cuenta con el email…" y tenía que esperar a que cada persona entrara.

## 2. Requisitos

- **R1.** Si el email no tiene cuenta, asignar un rol guarda una **invitación pendiente** (email, biblioteca, rol) en lugar de fallar.
- **R2.** Al crearse la cuenta (primer login), un trigger sobre `auth.users` crea la membresía y borra la invitación. El trigger nunca bloquea el alta: si falla, avisa y sigue.
- **R3.** El super admin ve y cancela todas las invitaciones. El admin de una biblioteca ve y cancela solo las de socio de su biblioteca.
- **R4.** La tabla `invitaciones` no tiene acceso directo, porque los emails son datos personales. Se usa solo mediante funciones `security definer`.
- **R5.** Una invitación de socio no pisa una invitación de admin o estudiante.

## 3. Diseño

- Migración `20261201001600_010_invitaciones.sql`:
  - tabla `invitaciones` (`unique(email, biblioteca_id)`, email en minúsculas);
  - funciones `guardar_invitacion` (interna), `invitaciones_pendientes()` y `cancelar_invitacion(id)`;
  - `asignar_membresia` devuelve `null` si invitó, y `asignar_socio` devuelve `'invitado'`;
  - trigger `aplicar_invitaciones` sobre `auth.users`.
- Pruebas: `tests/sql/98-invitaciones-010.sql`.
- UI: en el panel de super admin y en Socios, las invitaciones aparecen como "invitación pendiente" con un botón para cancelarlas.

## 3b. Corrección: alta de cuentas bloqueada

En producción existía `handle_new_user()`, un resto de plantilla que nunca estuvo en el repo. Estaba colgada de un trigger en `auth.users` e insertaba en `usuarios (id, nombre_completo, rol)`, columnas que ya no existen. Por eso toda cuenta nueva fallaba con *"Database error saving new user"*, y desde febrero no se pudo crear ninguna.

- `20261201001700_010_quitar_handle_new_user.sql` quita ese trigger (lo busca por nombre de función) y la función.
- La prueba `99-alta-usuarios-010.sql` simula el trigger viejo y verifica que la migración lo quite.
- `useAuth` ahora muestra el error que Supabase devuelve en la URL (`error_description`), en lugar de que parezca que la página solo se recargó.

## 4. Fuera de alcance

- Enviar el correo de invitación. Por ahora el admin le pasa el link a la persona.

## 5. Tareas

- [x] T1 Migración y pruebas SQL.
- [x] T2 Panel de super admin: aviso de invitación y lista de pendientes.
- [x] T3 Socios: invitación y lista de pendientes.
- [x] T4 Quitar `handle_new_user` y mostrar los errores de login.
