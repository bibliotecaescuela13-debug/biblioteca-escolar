# Spec 006 — Multi-biblioteca (super admin)

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada (2026-12-19) — fases 1 a 4; la fase 4 se aplica en producción con `supabase-migration-006-fase4-contraer.sql` |
| Fecha | 2026-12-18 |
| Requisitos PRD | Nuevo RF-13 a RF-16; cambia el no-objetivo "multi-escuela" |
| PR / commits | Fase 1: `supabase-migration-006-fase1-expandir.sql` · Fase 2: `supabase-migration-006-fase2-politicas.sql` |

## 1. Contexto

Hoy el sistema atiende a una sola biblioteca (Mariano Moreno, Escuela N° 13). Se quiere que varias bibliotecas escolares usen la misma aplicación, cada una con sus datos aislados, y que un **super admin** las dé de alta y les asigne administradores.

Punto de partida (ya en producción):

- RLS en todas las tablas; solo `libros` es de lectura pública.
- Tabla `roles (user_id, rol)` con `is_library_admin()` y RPC `mi_rol()` (spec 003).
- Triggers de stock en `prestamos` / `libros` (spec 001).

### Decisión de arquitectura: base compartida con `biblioteca_id`

| Opción | A favor | En contra |
|---|---|---|
| **Compartida + `biblioteca_id` + RLS** (elegida) | 1 proyecto gratis; un solo esquema que mantener; estadísticas globales con una consulta | Una política mal escrita podría mezclar datos → se mitiga con tests de aislación (R12) |
| Un proyecto Supabase por biblioteca | Aislación física | Plan Free: 2 proyectos activos; N migraciones por cambio; sin vista global |
| Un schema de Postgres por biblioteca | Aislación lógica fuerte | Supabase expone un schema por API; complejidad alta para el tamaño del proyecto |

## 2. Requisitos (EARS)

### Bibliotecas
- **R1.** El sistema deberá almacenar bibliotecas con: nombre, escuela, localidad, `slug` único (para la URL) y estado `activa`.
- **R2.** Solo un `superadmin` deberá poder crear, editar y desactivar bibliotecas.
- **R3.** Si una biblioteca está inactiva, entonces sus admins no deberán poder escribir datos y su catálogo no deberá mostrarse públicamente.

### Aislación de datos
- **R4.** Toda fila de `libros`, `usuarios`, `prestamos`, `servicios_impresion`, `servicios_video`, `actividades_lectura` y `asistencia_lectura` deberá pertenecer a exactamente una biblioteca (`biblioteca_id not null`).
- **R5.** Un admin de biblioteca deberá leer y escribir **solo** filas de las bibliotecas donde es admin. Lo garantiza RLS, no el frontend.
- **R6.** Si se intenta registrar un préstamo con un libro o un usuario de otra biblioteca, entonces el sistema deberá rechazarlo en la base de datos.
- **R7.** Cuando un admin inserta una fila sin indicar biblioteca, el sistema deberá rechazarla (no se adivina la biblioteca).

### Roles
- **R8.** El sistema deberá soportar los roles `superadmin` (global), `admin` y `estudiante` (por biblioteca). Una persona podrá ser admin de más de una biblioteca.
- **R9.** El `superadmin` deberá poder asignar y quitar admins de cualquier biblioteca. Un admin no deberá poder modificar roles.
- **R10.** El super admin **no** deberá leer los datos personales (usuarios, préstamos) de las bibliotecas por defecto; ve datos agregados (cantidades). Ver §3.6.

### Catálogo público y panel
- **R11.** El OPAC deberá mostrarse por biblioteca en `/b/<slug>`; la raíz `/` deberá listar las bibliotecas activas.
- **R12.** Deberá existir un test automatizado de aislación: un admin de la biblioteca A obtiene 0 filas al leer datos de la B y falla al escribirlos.
- **R13.** Cuando un admin pertenece a varias bibliotecas, la interfaz deberá permitirle elegir con cuál trabaja.
- **R14.** El panel de super admin deberá mostrar: ABM de bibliotecas, admins de cada una y totales por biblioteca (libros, préstamos activos, vencidos).

### Migración
### Catálogo compartido (modelo FRBR simplificado)
- **R16.** El sistema deberá separar la **obra** (datos bibliográficos: ISBN, título, autor, editorial, categoría, portada), compartida entre bibliotecas, de la **existencia** (ubicación, cantidad total y disponible), propia de cada biblioteca.
- **R17.** Cuando un admin cataloga por ISBN o título, el sistema deberá buscar primero en `obras`; si no la encuentra, deberá consultar Google Books y Open Library y crear la obra.
- **R18.** Cualquier admin deberá poder crear una obra. Si la obra tiene existencias en otra biblioteca, entonces solo un `superadmin` deberá poder editarla.
- **R19.** El stock, los préstamos y los triggers deberán operar sobre `existencias`, por biblioteca.

### Identidad visual por biblioteca
- **R20.** El encabezado, el OPAC, el pie de página y las pantallas de carga y acceso deberán mostrar nombre, escuela, dirección, localidad y logo de la biblioteca actual, sin textos institucionales fijos en el código.
- **R21.** Cada biblioteca deberá tener un `tema` de una lista cerrada (`calido`, `bosque`, `oceano`, `uva`), aplicado con variables CSS; `calido` es la paleta actual y el valor por defecto.
- **R22.** Si una biblioteca no tiene `logo_url`, entonces el sistema deberá mostrar el ícono por defecto.

- **R15.** Los datos actuales deberán quedar asignados a la biblioteca "Mariano Moreno" sin pérdida y sin cortar el servicio más que el tiempo del deploy.

### Fuera de alcance

- Préstamos entre bibliotecas (interbibliotecarios).
- Colores o tipografías libres por biblioteca (solo temas de la lista cerrada, R21).
- OPAC colectivo ("¿qué escuela tiene este libro?") — queda habilitado por R16, se especifica aparte.
- Facturación o planes por biblioteca.
- Que una persona de la comunidad sea "usuario" de varias bibliotecas con la misma ficha (cada biblioteca tiene sus propias fichas).

## 3. Diseño

### 3.1 Esquema nuevo

```sql
create table public.bibliotecas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  nombre text not null,
  escuela text,
  localidad text,
  direccion text,
  logo_url text,
  tema text not null default 'calido' check (tema in ('calido', 'bosque', 'oceano', 'uva')),
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

-- Roles: de "uno por usuario" a "uno por (usuario, biblioteca)".
-- superadmin se guarda con biblioteca_id NULL.
create table public.membresias (
  user_id uuid not null references auth.users(id) on delete cascade,
  biblioteca_id uuid references public.bibliotecas(id) on delete cascade,
  rol text not null check (rol in ('superadmin', 'admin', 'estudiante')),
  created_at timestamptz not null default now(),
  check ((rol = 'superadmin') = (biblioteca_id is null))
);
create unique index membresias_unica
  on public.membresias (user_id, coalesce(biblioteca_id, '00000000-0000-0000-0000-000000000000'::uuid));
```

`roles` (spec 003) se migra a `membresias` y queda como vista de compatibilidad hasta retirarla.

### 3.1 bis Catálogo: `obras` y `existencias`

```sql
create table public.obras (
  id uuid primary key default gen_random_uuid(),
  isbn text unique,                 -- normalizado sin guiones; NULL para obras sin ISBN
  titulo text not null,
  autor text, editorial text, anio_publicacion integer, categoria text,
  portada_url text, descripcion text,
  creada_por uuid references auth.users(id),
  created_at timestamptz not null default now()
);
-- "libros" pasa a ser "existencias": obra_id + biblioteca_id + ubicación + cantidades + estado.
```

- Migración: por cada fila de `libros` se crea (o reutiliza por ISBN) una obra y la fila queda como existencia con `obra_id`. `libros` se renombra a `existencias` y se deja una vista `libros` (`security_invoker = true`) para no romper el frontend hasta la fase 3.
- `prestamos.libro_id` pasa a referenciar `existencias` (mismo id: no cambia ningún préstamo).
- `obras`: lectura pública; insertar cualquier admin; editar según R18 con la función `puede_editar_obra(id)`.
- `prestamos.libro_titulo` sigue siendo la foto histórica del título.

### 3.2 Funciones de autorización (`security definer`, `stable`)

| Función | Devuelve |
|---|---|
| `es_superadmin()` | `true` si el usuario tiene rol `superadmin` |
| `es_admin_de(b uuid)` | `true` si es admin de la biblioteca `b` **y** está activa |
| `mis_membresias()` | RPC para el frontend: `(biblioteca_id, slug, nombre, rol)` |

`is_library_admin()` y `mi_rol()` se mantienen durante la transición (fase 2) y se eliminan al final.

### 3.3 Columna `biblioteca_id` y RLS

En cada tabla de datos: `biblioteca_id uuid not null references bibliotecas(id) on delete restrict` + índice.

Política tipo (una por tabla):

```sql
create policy "Admin de la biblioteca" on public.prestamos for all to authenticated
using (public.es_admin_de(biblioteca_id))
with check (public.es_admin_de(biblioteca_id));
```

`libros` además: lectura pública solo si la biblioteca está activa.

### 3.4 Integridad entre bibliotecas (R6)

Claves foráneas compuestas, así la regla la impone el motor y no un trigger:

```sql
alter table libros   add unique (id, biblioteca_id);
alter table usuarios add unique (id, biblioteca_id);
alter table prestamos
  add foreign key (libro_id, biblioteca_id)   references libros   (id, biblioteca_id),
  add foreign key (usuario_id, biblioteca_id) references usuarios (id, biblioteca_id);
```

Lo mismo para `servicios_*` y `asistencia_lectura`. Los triggers de stock no cambian: siguen operando por `libro_id`.

### 3.5 Frontend

- Router mínimo: `/` (lista de bibliotecas), `/b/:slug` (OPAC + panel), `/superadmin`.
- `useAuth` usa `mis_membresias()`; nuevo `useBibliotecaActual()` con selector si hay más de una (R13).
- `services/tablas.js`: toda lectura filtra `.eq('biblioteca_id', actual)` (por claridad y rendimiento; la seguridad la da RLS) y toda escritura incluye `biblioteca_id`.
- Nuevo `modules/ModuloSuperAdmin.jsx` (R14) con totales vía una función SQL agregada (`estadisticas_bibliotecas()`), sin acceso a filas personales.
- Textos institucionales: hoy fijos en `App.jsx`, `ModuloOPAC.jsx`, `Footer.jsx`, `LoadingScreen.jsx` y `AccessDenied.jsx`; pasan a leerse de `bibliotecas` (R20).
- Temas (R21): `src/styles/temas.css` define `--color-primario`, `--color-secundario`, `--color-fondo`… por `[data-tema="..."]`; Tailwind los usa con `theme.extend.colors` (`primario: 'rgb(var(--color-primario) / <alpha-value>)'`). Se eligen colores libres solo en código, no en la app, porque Tailwind genera el CSS al compilar y así se garantiza contraste WCAG AA.
- Catalogación (R17): primero `obras` por ISBN normalizado o título; después las APIs externas, como hoy (`services/bookLookup.js`). El formulario separa "datos de la obra" (solo lectura si R18 no permite editar) de "datos de este ejemplar" (ubicación, cantidad).
- Vistas nuevas: `/` con tarjetas de bibliotecas activas; `/superadmin` con tabla de bibliotecas, totales y alta con vista previa del tema; selector de biblioteca en el encabezado (R13).

### 3.6 Super admin y datos personales

Por la Ley 25.326 y el principio de mínimo privilegio, el super admin **gestiona bibliotecas, no lee fichas de alumnos**. Si necesita operar dentro de una biblioteca (soporte), se agrega a sí mismo como `admin` de esa biblioteca: queda registrado en `membresias` y es visible para todos.

### 3.7 Migración por fases (expand → migrate → contract)

| Fase | Qué se hace | ¿Corta el servicio? |
|---|---|---|
| 1. Expandir | Crear `bibliotecas`, `membresias`, funciones; agregar `biblioteca_id` **nullable**; insertar "Mariano Moreno"; rellenar `biblioteca_id` en todas las filas; copiar `roles` → `membresias` | No: la app actual ignora las columnas nuevas |
| 2. Políticas | Reemplazar políticas por `es_admin_de(biblioteca_id)`; `biblioteca_id not null`; FKs compuestas | No: la app actual sigue funcionando porque sus admins son admins de Mariano Moreno, y un `default` temporal en `biblioteca_id` cubre las inserciones viejas |
| 3. Frontend | Publicar el frontend multi-biblioteca | Solo el deploy |
| 4. Contraer | Quitar el `default` temporal, `is_library_admin()`, `mi_rol()` y la tabla `roles` | No |

Cada fase es un archivo SQL nuevo e idempotente (`supabase-migration-006-faseN-*.sql`), aplicado y verificado antes del siguiente.

## 4. Tareas

- [x] T1 SQL fase 1 (expandir + rellenar) con consultas de verificación.
- [x] T1b SQL fase 1: `obras` + `libros.obra_id` con deduplicación por ISBN normalizado. *(ver nota de implementación: el renombre a `existencias` se posterga)*
- [x] T2 SQL fase 2 (políticas, `not null`, FKs compuestas, `default` temporal).
- [x] T3 Tests de aislación de RLS (R12): script SQL que simula dos admins con `set local request.jwt.claims` y verifica lecturas y escrituras cruzadas.
- [x] T4 Router (`useRuta`, `lib/rutas.js`) y `useBiblioteca(slug)`; `mis_membresias()` en `useAuth`. *(entrega 3b)*
- [x] T5 `services/tablas.js` y escrituras de los módulos con `biblioteca_id`. *(entrega 3b)*
- [x] T6 Página `/` con bibliotecas activas y OPAC por `slug`. *(entrega 3b)*
- [x] T7 Panel `/superadmin` (`PaginaSuperAdmin`) + `estadisticas_bibliotecas()`. *(entrega 3c)*
- [x] T8 Textos institucionales desde `bibliotecas` y temas con variables CSS. *(entrega 3a)*
- [x] T8b Catalogación con búsqueda en `obras` y edición según R18. *(entrega 3d)*
- [x] T9 SQL fase 4 (contraer): `supabase-migration-006-fase4-contraer.sql`. Verifica antes de borrar (roles sin membresía, políticas o funciones dependientes) y aborta si algo depende. `is_library_admin()` pasa a llamarse `es_admin_de_alguna()`.
- [x] T10 Actualizar `PRD.md` (quitar no-objetivo, sumar RF-13–16) y `AGENTS.md` (nueva regla invariante: todo dato lleva `biblioteca_id`).

## 5. Criterios de aceptación

- [x] CA1 Tras la fase 1: `select count(*) from <tabla> where biblioteca_id is null` = 0 en todas las tablas.
- [x] CA2 Con dos bibliotecas de prueba, el test de aislación (T3) pasa: 0 filas cruzadas y escrituras cruzadas rechazadas.
- [x] CA3 Insertar un préstamo con libro de la biblioteca A y usuario de la B falla por FK.
- [x] CA4 El super admin crea una biblioteca y le asigna un admin; ese admin entra y ve un panel vacío; Mariano Moreno no cambia.
- [x] CA5 El super admin ve totales de cada biblioteca pero `select * from usuarios` le devuelve 0 filas.
- [x] CA6 Desactivar una biblioteca oculta su OPAC y bloquea escrituras de sus admins.
- [x] CA7a Dos bibliotecas catalogan el mismo ISBN → 1 fila en `obras`, 2 en `libros` (el renombre a `existencias` se descartó: ver notas); prestar en A no cambia el stock de B.
- [x] CA7b Un admin de A no puede editar una obra que B también tiene; el super admin sí.
- [x] CA7c Cambiar el tema de una biblioteca a `bosque` cambia los colores sin redeploy; sin `logo_url` se ve el ícono por defecto.
- [x] CA7 `npm test` y `npm run build` sin errores.

## 5 bis. Notas de implementación — fase 1

- **`libros` no se renombra todavía a `existencias`** (desvío de §3.1 bis). Con la tabla intacta, la app actual sigue escribiendo sin vista intermedia y sin riesgo; el renombre va en la fase 4, cuando el frontend ya use `obra_id`.
- `biblioteca_id` queda nullable con `default biblioteca_por_defecto()` (Mariano Moreno): las inserciones de la app actual se asignan solas. El `default` se quita en la fase 4 (R7).
- Las obras se crean con el trigger `vincular_obra` (BEFORE INSERT/UPDATE en `libros`), en modo **security invoker**: lo autoriza la política "Admins crean obras", no un dueño que saltee el RLS. Durante la transición la política también acepta `is_library_admin()`, para admins dados de alta solo en `roles`.
- Los libros sin ISBN no se deduplican (el título solo no identifica una edición). Si dos libros tienen el mismo ISBN y títulos distintos, la obra toma uno de ellos: la consulta de verificación los lista para revisar.
- `roles` y `is_library_admin()` no cambian: las políticas actuales siguen protegiendo los datos hasta la fase 2.
- **Saneamiento de stock (paso 0, agregado tras el primer intento en producción).** La migración falló con `libros_disponibilidad_valida`: había libros con `cantidad_disponible > cantidad_total` anteriores a la spec 001 (el constraint es `NOT VALID`, así que existen pero no admiten updates). El paso 0 recalcula total y disponible desde los préstamos no devueltos, registra cada cambio en `correcciones_stock_006` y valida el constraint para todas las filas (cierra la deuda de la spec 001). La transacción fallida no había aplicado nada.
- Banco de pruebas local: `tests/sql/run.sh` (Postgres desechable con un stub de Supabase). Verificado: 0 filas sin biblioteca ni obra, idempotencia (dos corridas), stock intacto, flujos de la app actual como admin, otra cuenta sin acceso, anónimo solo ve bibliotecas y obras.

## 5 ter. Notas de implementación — fase 2

- `membresias` pasa a ser la única fuente de roles: `is_library_admin()` y `mi_rol()` se redefinen sobre ella, así el frontend actual sigue funcionando sin cambios. La tabla `roles` queda sin uso (se borra en la fase 4). **Desde la fase 2, los admins se suman en `membresias`.**
- Con el frontend actual, el super admin sin membresía de admin entra como visitante; su panel llega en la fase 3.
- `estadisticas_bibliotecas()` (R14) se adelantó a esta fase: devuelve solo cantidades y solo al super admin.
- Test de aislación `tests/sql/40-aislacion-fase2.sql`: dos bibliotecas, sus admins y un super admin; cubre CA2, CA3, CA5, CA6 y CA7b. Se verificó que detecta fugas debilitando a propósito una política (falló con "FALLA CA2").

## 5 quater. Notas de implementación — entrega 3a (identidad visual)

- Clases `amber-*` → `primario-*`, `orange-*` → `secundario-*`, `to-red-*` decorativo → `to-acento-*`. El rojo y el verde con significado (eliminar, vencido, sin stock, disponible) no cambian con el tema.
- Temas generados desde la paleta oficial de Tailwind (`scripts/generar-temas.mjs`): cálido = amber/orange/red (idéntico al original), bosque = emerald/green/teal, océano = sky/blue/indigo, uva = violet/purple/fuchsia. Contraste WCAG verificado para los pares de color que usa la app en los 4 temas.
- Regresión visual: capturas del build anterior y del nuevo en tema cálido, OPAC y panel admin: **0 píxeles distintos**.
- La biblioteca se elige con `VITE_BIBLIOTECA_SLUG` (por defecto `mariano-moreno`); en la 3b sale de la URL. Si Supabase no responde se usan los datos de respaldo, nunca queda la app sin nombre.
- Se corrigió de paso el `@import` de Google Fonts, que estaba después de `@tailwind` (los navegadores ignoran un `@import` que no va al principio).
- Pendiente para la 3b: el enlace de Facebook de "Recursos y herramientas" es de la Escuela 13; los recursos deberían ser por biblioteca.

## 5 quinquies. Notas de implementación — entrega 3b (rutas y contexto)

- Rutas: `/` lista las bibliotecas activas (con una sola entra directo), `/b/:slug` es la app de esa biblioteca, el resto muestra "no encontrada". Sin dependencia nueva: History API en `useRuta`; Netlify ya redirige todo a `index.html`.
- `AppBiblioteca` se monta con `key={slug}`: al cambiar de biblioteca no queda estado de la anterior.
- Permisos de UI con `permisosEn(membresias, bibliotecaId)`. El super admin **no** ve datos personales de una biblioteca por ser super admin (coincide con `es_admin_de`, R14); solo si además es admin de ella.
- Lecturas: todas con `.eq('biblioteca_id', id)` además del RLS (un admin de dos bibliotecas vería las dos). Altas: `conBiblioteca(filas, id)`; el default de la columna sigue como red hasta la fase 4.
- Recursos del OPAC por biblioteca: `supabase-migration-006-fase3-recursos.sql` (columna `bibliotecas.recursos jsonb`). El frontend descarta recursos sin título o con URL que no sea http(s).
- Login: `redirectTo` vuelve a la misma `/b/:slug`.

## 5 sexies. Notas de implementación — entrega 3c (super admin)

- Ruta `/superadmin`: tarjetas por biblioteca (también inactivas) con totales de `estadisticas_bibliotecas()`, alta/edición con vista previa del tema y gestión de admins/estudiantes.
- `supabase-migration-006-fase3c-superadmin.sql`: `miembros_de_bibliotecas()` (emails de los miembros, solo super admin) y `asignar_membresia(email, biblioteca, rol)`. Las dos son `security definer` porque leen `auth.users`, que el cliente no puede leer; ambas verifican `es_superadmin()`.
- Asignar por email exige que la persona haya iniciado sesión con Google una vez (si no, no existe en `auth.users`): el error lo explica.
- No se puede asignar `superadmin` desde la app (solo por SQL), ni se listan super admins: evita quitarse el acceso por error.
- Test: `tests/sql/50-superadmin-fase3c.sql` (super admin asigna, re-asigna sin duplicar, rechaza email inexistente y rol superadmin; un admin común no ve miembros, no asigna, no crea bibliotecas).

## 5 septies. Notas de implementación — T8b (catalogación con `obras`)

- Sin SQL nuevo: usa la política "Admins crean obras", `puede_editar_obra()` (fase 2) y el trigger `vincular_obra` (fase 1).
- `BuscadorObras`: busca primero en `obras` (ISBN normalizado exacto, o título con `ilike` escapando `%` y `_`); si no hay resultados, o si la persona lo pide, consulta Google Books y Open Library.
- Elegir una obra existente envía `obra_id` y bloquea los datos bibliográficos (se usa la ficha tal cual). "Cargar una ficha propia" la desvincula; ojo: si el ISBN coincide, el trigger igual la vincula a la obra existente (deduplicación por ISBN).
- Al editar un libro se consulta `puede_editar_obra(obra_id)`. Si es `false` (otra biblioteca la tiene) se bloquean título, autor, ISBN, categoría y portada: solo se editan ubicación y cantidad. Si es `true`, la ficha de la obra se actualiza junto con el libro.
- Ante un error al consultar el permiso, la UI bloquea (no ofrece lo que la base rechazaría).

## 6. Riesgos y rollback

| Riesgo | Mitigación |
|---|---|
| Política RLS mal escrita mezcla datos entre escuelas | Test de aislación (T3) obligatorio antes de la fase 3; revisar el Advisor de Supabase |
| Una vista o función `security definer` saltea el RLS (como pasó con `vista_prestamos_activos`) | Toda vista nueva con `security_invoker = true`; las funciones `security definer` solo devuelven datos agregados o del propio usuario |
| Quedarse sin admin al migrar roles | La fase 1 copia `roles` → `membresias` sin borrar nada; `roles` se elimina recién en la fase 4 |
| Plan Free: 500 MB y sin backups | Estimar volumen por biblioteca antes de sumar escuelas; backup manual (`pg_dump`) antes de cada fase |
| Responsabilidad legal por datos de varias escuelas | Acuerdo con cada escuela u organismo coordinador antes de dar de alta bibliotecas reales |

**Rollback:** fases 1 y 2 son reversibles mientras no se publique el frontend nuevo (las columnas sobrantes no molestan; se restauran las políticas anteriores de `supabase-migration-security-loans.sql` y `supabase-migration-roles.sql`). Después de la fase 3, el rollback es volver a publicar el deploy anterior; la fase 4 se aplica recién cuando la 3 lleva al menos una semana estable.

## 7. Estimación

| Bloque | Tamaño |
|---|---|
| SQL fases 1, 2 y 4 + tests de aislación | Mediano |
| Router, contexto de biblioteca y servicios | Mediano |
| Panel super admin | Chico |
| Catálogo compartido (`obras` / `existencias`) | Mediano |
| Identidad visual (textos + temas) | Chico |
| Total | 4–5 PR |


## Cierre

- CA1 en `tests/sql/20`, CA2/CA3/CA5/CA6/CA7b en `tests/sql/40`, CA4 en `tests/sql/50`, fase 4 en `tests/sql/80`.
- **Desvío:** `libros` no se renombra a `existencias`. Cada fila de `libros` ya es la existencia de una biblioteca (con `obra_id` hacia el catálogo compartido); renombrarla tocaría todo el frontend y los triggers de stock sin beneficio funcional.
