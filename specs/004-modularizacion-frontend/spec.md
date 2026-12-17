# Spec 004 — Modularización del frontend

| Campo | Valor |
|---|---|
| Estado | 📝 Propuesta |
| Fecha | 2026-12-17 |
| Requisitos PRD | RNF-04, RNF-07 |
| PR / commits | — |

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

- [ ] T1 Extraer componentes UI.
- [ ] T2 Crear `services/` y `useCrud`.
- [ ] T3 Migrar módulos de a uno (un commit por módulo).
- [ ] T4 Recarga por tabla.

## 5. Criterios de aceptación

- [ ] CA1 `npm run build` sin errores ni warnings nuevos.
- [ ] CA2 Prueba manual de alta/edición/baja en los 7 módulos.
- [ ] CA3 `wc -l src/**/*.jsx` ≤ 300 por archivo.

## 6. Riesgos y rollback

Refactor grande: hacerlo incremental, un PR por grupo de módulos.
