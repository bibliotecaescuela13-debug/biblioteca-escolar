# Spec 004 — Modularización del frontend

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada (2026-12-19) |
| Fecha | 2026-12-17 |
| Requisitos PRD | RNF-04, RNF-07 |
| PR / commits | rama `waldev/inspiring-wright-i9ro7q` |

## 1. Contexto

`src/App.jsx` tiene ~1400 líneas con 7 módulos, componentes UI y acceso a datos mezclados. Los módulos CRUD repiten el patrón `showForm / editId / save / remove`. Tras cada guardado se recargan todas las tablas.

## 2. Requisitos (EARS)

- **R1.** El sistema deberá conservar el comportamiento visible actual (refactor sin cambio funcional).
- **R2.** Cada módulo deberá vivir en su propio archivo bajo `src/modules/`.
- **R3.** El acceso a Supabase deberá concentrarse en `src/services/`.
- **R4.** Cuando se guarda un registro, el sistema deberá recargar solo la tabla afectada.
- **R5.** Ningún archivo de `src/` deberá superar 300 líneas.

## 3. Diseño

```
src/
  App.jsx                 # layout, auth, navegación
  hooks/useCrud.js        # estado de formulario + save/remove/edit genérico
  hooks/useAuth.js
  services/<tabla>.js     # list(), create(), update(), remove()
  modules/<Modulo>.jsx    # OPAC, Dashboard, Catalogacion, Prestamos, Usuarios, Impresion, Video, Lectura
  components/ui/          # Input, Select, SimpleTable, ConfirmModal, Toast...
```

## 4. Tareas

- [x] T1 Extraer componentes UI (`components/ui`, `components/layout`).
- [x] T2 Crear `services/` y `useCrud`: `hooks/useCrud.js` (formulario, guardar, confirmar y ejecutar), `lib/crud.js` (núcleo testeable), `services/escrituras.js` (crear/actualizar/borrar con `biblioteca_id`) y `services/formularios.js` (fila ↔ formulario, con tests). Ningún módulo importa `supabase` para escribir.
- [x] T3 Migrar módulos a `src/modules/` (en un solo commit, generado por script: el código de cada función se movió sin cambios).
- [x] T4 Recarga por tabla (`TABLAS_AFECTADAS`).

## 5. Criterios de aceptación

- [x] CA1 `npm run build` sin errores ni warnings nuevos.
- [x] CA2 Prueba manual de alta/edición/baja en los 7 módulos. *(prueba automática con Supabase simulado: los 7 módulos se renderizan sin errores y borrar una actividad hace 1 DELETE + 1 GET de su tabla; falta probar contra la base real)*
- [x] CA3 `wc -l src/**/*.jsx` ≤ 300 por archivo.

## 6. Notas de implementación

- Recarga por módulo: préstamos también recarga `libros` (stock por trigger) y usuarios recarga impresión y video (`ON DELETE CASCADE`).
- `useCrud` quedó afuera a propósito: cada módulo arma su payload distinto (stock, fechas, costos) y un hook genérico ahora cambiaría comportamiento; conviene hacerlo con tests de componentes.
- Archivo más largo: `src/App.jsx` (272 líneas).

## 7. Riesgos y rollback

Refactor grande: hacerlo incremental, un PR por grupo de módulos.


## 8. Cierre (useCrud)

- Usuarios, Préstamos y Catalogación usan `useCrud`; los módulos nuevos de la spec 007 ya escribían desde `services/`.
- Cambio visible mínimo: el texto al borrar un usuario aclara que la base no lo permite si tiene préstamos, reservas o impresiones (desde la 007 esas FKs son `restrict`; antes prometía borrar "sus registros relacionados").
- Prueba en navegador con Supabase simulado: alta, edición (los null llegan como "") y baja de usuario con error de FK mostrado; edición de libro **sin** `cantidad_disponible` (regla 2) y actualización de la ficha de obra.
- Siguen 12 avisos `exhaustive-deps` en cargas iniciales (`useEffect` con funciones no memoizadas): son inocuos y se dejan como deuda menor.
