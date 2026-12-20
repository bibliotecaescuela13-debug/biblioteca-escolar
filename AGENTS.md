# AGENTS.md — Contexto para IA y agentes de código

Guía para cualquier asistente (Claude Code, Codex, Copilot, Cursor…) que trabaje en este repositorio. Leer **antes** de modificar código.

## Qué es

SPA de gestión para **bibliotecas escolares argentinas** (multi-biblioteca): catálogo público (OPAC), préstamos, usuarios, agenda de espacios (sala de video, lectura), impresión con cobro y dashboard por año lectivo. Idioma del dominio, la UI y la documentación: **español (rioplatense)**.

Producto y requisitos: [`PRD.md`](PRD.md). Cambios: [`specs/`](specs/README.md).

## Stack

- React 18 + Vite 5 + Tailwind 3 + `lucide-react` (JavaScript, sin TypeScript).
- Supabase: PostgreSQL + Auth (Google OAuth) + RLS. **No hay backend propio.**
- Deploy estático en Vercel (`vercel.json`; fallback SPA a `index.html`). `netlify.toml` queda como alternativa.

## Comandos

```bash
npm install
npm run dev      # servidor local
npm test         # tests unitarios (Vitest)
npm run lint     # ESLint (los errores rompen el CI; los avisos son deuda conocida)
npm run build    # verificación mínima obligatoria antes de commitear
```

Variables: copiar `.env.example` a `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Sin ellas la app arranca en modo degradado (`isSupabaseConfigured = false`).

## Mapa del código

| Ruta | Contenido |
|---|---|
| `src/App.jsx` | Ruteador: `/` → `PaginaInicio` (portal de la red, spec 013), `/b/:slug` → `AppBiblioteca`, `/superadmin` → `PaginaSuperAdmin`, resto → 404 (`src/pages/`) |
| `src/AppBiblioteca.jsx` | Layout de una biblioteca, navegación, estado de las tablas y recarga por módulo |
| `src/modules/` | Una pantalla por archivo (`ModuloPrestamos.jsx`, `Dashboard.jsx`…), exportadas en `index.js` |
| `src/components/ui/`, `src/components/layout/` | Componentes reutilizables (`Campo` = etiqueta + ayuda, `Input`, `SimpleTable`, `ConfirmModal`…) y de layout (`Footer`…) |
| `src/hooks/` | `useAuth` (sesión + `mis_membresias()`), `useBiblioteca(slug)` (identidad + tema), `useRuta` (History API), `useFeedback` (toasts y confirmaciones), `useEditFormScroll`, `useCrud` (formulario + guardar/confirmar/ejecutar, spec 004) |
| `src/services/` | `tablas.js` (lecturas y `TABLAS_AFECTADAS`), `escrituras.js` (crear/actualizar/borrar), `formularios.js` (fila ↔ formulario), `biblioteca.js` (identidad), `superadmin.js` (ABM bibliotecas, miembros e invitaciones), `obras.js` (catálogo compartido, R18), `configuracion.js` (spec 007: año lectivo, horarios, precios), `grupos.js` (grupos por año, copia R4), `agenda.js` (usos y superposición), `impresiones.js` (impresión con cobro, cuenta corriente y pagos), `estadisticas.js` (dashboard por año lectivo, R22), `catalogo.js` (spec 008: CDU, signatura, filtros del OPAC, ejemplares), `digitales.js` (spec 008 fase D: recursos digitales, catálogo unificado, socios y reporte `.txt`; spec 012: lote título + URL), `inventario.js` (spec 008 fase C: lotes, ingreso en serie, recuento, libro de inventario e importación CSV), `catalogarRapido.js` (spec 011: búsqueda local tolerante, sugerencia de clasificación, sesión de carga, bandeja a completar), `red.js` (spec 013: portal de la red, agrupación por localidad, búsqueda en toda la red, "mi biblioteca"), `vencidos.js` (spec 009: vencidos por curso, recordatorio, ranking de aperturas), `bookLookup.js` (Google Books / Open Library) |
| `src/lib/supabase.js` | Cliente Supabase con validación de env |
| `src/lib/rutas.js`, `src/lib/permisos.js` | Parseo de rutas; `permisosEn(membresias, bibliotecaId)` (solo UI, el RLS manda) |
| `src/lib/code128.js` | Código de barras Code 128 (etiquetas de inventario, spec 008 fase B) |
| `src/lib/exportUtils.js` | CSV: escape anti-fórmulas, parser RFC 4180, validación de usuarios (tests en `exportUtils.test.js`) |
| `supabase/migrations/20261201000100_esquema_base.sql` | Tablas base: usuarios, impresión, video, lectura |
| `supabase/migrations/20261201000200_libros_prestamos.sql` | Libros, préstamos, triggers de stock |
| `supabase/migrations/20261201000300_seguridad_prestamos.sql` | RLS de admin + triggers (aplicar sobre esquemas existentes) |
| `supabase/migrations/20261201000400_roles_003.sql` | Tabla `roles`, `is_library_admin()` y RPC `mi_rol()` (spec 003; histórico: sus objetos se quitan en la fase 4 de la 006) |
| `supabase/migrations/20261201000500_vista_segura.sql` | `vista_prestamos_activos` con `security_invoker` |
| `supabase/migrations/20261201000600_006_fase1_expandir.sql` | Spec 006 fase 1: `bibliotecas`, `membresias`, `obras`, `biblioteca_id` |
| `supabase/migrations/20261201000700_006_fase2_politicas.sql` | Spec 006 fase 2: RLS por biblioteca (`es_admin_de`), FKs compuestas, roles desde `membresias` |
| `supabase/migrations/20261201000800_006_fase3_recursos.sql` | `bibliotecas.recursos` (enlaces del OPAC por biblioteca) |
| `supabase/migrations/20261201000900_006_fase3c_superadmin.sql` | `miembros_de_bibliotecas()`, `asignar_membresia()` (panel super admin) |
| `supabase/migrations/20261201001200_006_fase4_contraer.sql` | Spec 006 fase 4: quita `roles`, `mi_rol()`, `is_library_admin()` (→ `es_admin_de_alguna()`) y el default de `biblioteca_id` |
| `supabase/migrations/20261201001300_008_faseA_catalogacion.sql` | Spec 008 fase A: CDU (`clases_cdu`), clasificación en `obras`, `ejemplares` con inventario correlativo, `prestamos.ejemplar_id`, stock recalculado |
| `supabase/migrations/20261201001400_008_faseD_digitales.sql` | Spec 008 fase D: rol `socio` (alta/baja), `recursos_digitales` (URL por columna protegida), `abrir_recurso()`, `url_recurso()`, `emails_socios()` |
| `supabase/migrations/20261201001500_008_faseC_inventario.sql` | Spec 008 fase C: `lotes`, `recuentos`/`recuento_items`, `faltantes_recuento()`, `agregar_ejemplares(…, p_lote)` |
| `supabase/migrations/20261201001600_010_invitaciones.sql` | Spec 010: `invitaciones` (rol por email antes del primer login), trigger `aplicar_invitaciones` en `auth.users` |
| `supabase/migrations/20261201001700_010_quitar_handle_new_user.sql` | Quita el trigger viejo `handle_new_user` que bloqueaba toda alta de cuenta nueva |
| `supabase/migrations/20261201001800_008_fix_agregar_ejemplares.sql` | Corrige `agregar_ejemplares()` sin lote ni detalle (error *record "l" is not assigned yet*) |
| `supabase/migrations/20261201001900_013_portal_red.sql` | Spec 013: `bibliotecas.departamento` y `red` (textos del portal, fila única, editable por super admin) |
| `supabase/migrations/20261201001000_007_fase1_esquema.sql` | Spec 007: años lectivos, turnos/franjas, espacios, grupos, usos (reservas), tarifas, impresiones, pagos |
| `supabase/migrations/20261201001100_007_fase3_archivo.sql` | Spec 007 T4: tablas viejas → `archivo_2026_*` (solo lectura, se ven y exportan desde el Dashboard) |
| `.github/workflows/ci.yml`, `eslint.config.js`, `.nvmrc` | CI (spec 005): lint, tests, build y SQL en cada PR; Node 22 |
| `tests/sql/run.sh` | Recrea el esquema desde `supabase/migrations/` (R1) y corre las pruebas. Prueba local de migraciones contra Postgres desechable (stub de Supabase) |

## Modelo de datos (resumen)

`red` (textos del portal) · `bibliotecas` (localidad, departamento) · `invitaciones` (email + rol pendiente; se aplica al primer login) · `membresias` (user_id, biblioteca_id, rol ∈ superadmin/admin/estudiante/socio, alta_en, baja_en; sin fila = visitante; la tabla `roles` ya no existe) · `recursos_digitales` (URL solo vía `abrir_recurso()`) · `obras` (catálogo compartido; clasificación CDU, niveles, áreas, materias, género, tipo) · `ejemplares` (inventario correlativo por biblioteca, bajas con motivo, `lote_id`) · `lotes` · `recuentos` / `recuento_items` · `usuarios` (tipo ∈ docente/padre/estudiante) · `libros` (cantidad_total, cantidad_disponible, estado) · `prestamos` (libro_id, ejemplar_id, usuario_id, estado ∈ activo/devuelto/vencido) · spec 007: `anios_lectivos`, `turnos`, `franjas_horarias`, `espacios`, `servicios`, `grupos`, `usos`, `tarifas`, `impresiones`, `pagos` (todo dato operativo lleva `anio_lectivo_id`) · `archivo_2026_*` (formato anterior, solo lectura).

`usuario_nombre` y `libro_titulo` están desnormalizados a propósito (foto histórica del dato).

## Reglas invariantes (NO romper)

1. **La seguridad vive en RLS, no en React.** Ocultar un botón no protege nada. Todo cambio de permisos se hace en SQL con políticas.
2. **El stock lo maneja la base de datos.** Nunca enviar `cantidad_total` ni `cantidad_disponible` desde el cliente ni recalcularlo en JS: `recalcular_stock()` los calcula desde `ejemplares` (sin baja) y préstamos abiertos, y `proteger_stock_libro` ignora lo que mande el cliente (spec 008). Para sumar stock: `agregar_ejemplares()`; para quitar: baja del ejemplar.
3. **Toda lectura filtra y toda alta lleva `biblioteca_id`** (sin default: un alta sin biblioteca falla) (`cargarTablas(t, id)`, `conBiblioteca(filas, id)`).
4. **Solo el catálogo es de lectura pública** (`libros`, `obras`, `clases_cdu` y la ficha de `recursos_digitales` **sin** `url`). Las demás tablas contienen datos personales (incluidos menores, Ley 25.326). La URL de un recurso digital nunca se lee con `select`: no tiene `grant` de columna.
5. **Nunca commitear `.env`** ni claves `service_role`. La `anon key` es pública por diseño.
6. **Todo dato operativo nuevo lleva `anio_lectivo_id`**; un año cerrado y el `archivo_2026_*` son de solo lectura. **Impresiones y pagos no se editan ni se borran**: se anulan con motivo. El importe lo calcula la base. Un año lectivo cerrado es de solo lectura.
7. Los cambios de esquema van en **un archivo SQL nuevo e idempotente** en `supabase/migrations/AAAAMMDDhhmmss_nombre.sql` (timestamp posterior al último; `if not exists`, `drop … if exists`), nunca editando uno ya aplicado en producción. Sumarlo a `tests/sql/run.sh`.

## Flujo de trabajo (Spec-Driven Development)

1. Si el cambio no es trivial, buscar o crear su spec en `specs/NNN-nombre/spec.md` desde `specs/_plantilla/spec.md`.
2. No implementar una spec en estado `Propuesta` sin aprobación humana.
3. Marcar tareas `[x]` en la spec a medida que se completan; actualizar el estado y la tabla del PRD al cerrar.
4. Commits en *Conventional Commits* referenciando la spec: `feat(prestamos): … (spec 004)`.
5. Si el cambio toca SQL, correr `tests/sql/run.sh` contra un Postgres local. Ejecutar `npm run lint`, `npm test` y `npm run build` antes de dar el trabajo por terminado. El CI (`.github/workflows/ci.yml`) repite todo en cada PR: no mergear en rojo.

## Convenciones

- Componentes en PascalCase con prefijo `Modulo` para pantallas (`ModuloPrestamos`).
- Notificaciones con `toastSuccess`/`toastError`; confirmaciones con `confirmAction` (no `alert`/`confirm` nativos).
- Estilos solo con clases Tailwind. Colores de marca con las escalas temáticas `primario-*`, `secundario-*` y `acento-*` (nunca `amber`/`orange` directos): cambian con el tema de cada biblioteca. Los colores con significado (rojo = eliminar/vencido/error, verde = disponible) se escriben directos y no cambian con el tema.
- Temas: `src/styles/temas.css` se genera con `node scripts/generar-temas.mjs`; no editarlo a mano.
- Nombre, escuela, dirección y logo salen de `useBiblioteca()`; no escribir textos institucionales fijos.
- Fechas: columnas `DATE` en formato ISO `YYYY-MM-DD`. Para "hoy" usar `hoyIso()` de `src/lib/fechas.js`, **nunca** `toISOString()` (es UTC: después de las 21 h en Argentina da el día siguiente).

## Deuda técnica conocida

11 avisos `react-hooks/exhaustive-deps` en cargas iniciales (inocuos). Escrituras: pantallas CRUD con `useCrud` + `services/escrituras.js`; no importar `supabase` en los módulos.
