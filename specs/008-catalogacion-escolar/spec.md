# Spec 008 — Catalogación escolar: ejemplares, clasificación y recursos digitales

| Campo | Valor |
|---|---|
| Estado | ✅ Completada (2026-12-19): fases A, B, D y C |
| Fecha | 2026-12-19 |
| Depende de | Spec 006 (`obras` compartidas), 005 (migraciones y CI), 004 (`useCrud`) |
| Requisitos PRD | Amplía RF-02 y RF-15; nuevos RF-23 a RF-28 |
| PR / commits | PR #32 (spec + fase A), #33 (fase B), #34 (fase D), fase C en PR aparte |

## 1. Contexto

La catalogación actual es una ficha mínima: título, autor, ISBN, categoría (texto libre), ubicación y `cantidad_total`.

- No distingue ejemplares. Tres copias son "3": no se sabe cuál tiene cada alumno, no se puede dar de baja una sola, y no existe el **libro de inventario** que pide la inspección.
- No hay **clasificación** normalizada (CDU) ni **signatura topográfica** para el lomo.
- No hay **datos pedagógicos**: nivel, área o género. Por eso un docente no puede buscar "cuentos para 2.º ciclo sobre ambiente".
- No hay **materiales digitales**. Películas, audiolibros, libros digitales y videos de fuentes educativas (Educ.ar, Biblioteca Digital, Paka Paka) no tienen lugar, aunque se clasifican igual que los físicos.

Marco conceptual: el modelo **FRBR** de IFLA, simplificado a dos niveles:

```
obras (compartida, clasificación intelectual)
  ├── libros        (existencia de una biblioteca: signatura, ubicación) ── ejemplares (ítem físico: inventario, estado)
  └── recursos_digitales (de una biblioteca: URL, formato, acceso)
```

## 2. Requisitos (EARS)

### Fase A — Ejemplares, clasificación y datos pedagógicos
- **R1.** Cada copia física deberá ser un **ejemplar** con un **número de inventario generado por la base de datos**: correlativo por biblioteca, sin huecos por concurrencia, nunca reutilizado y no editable.
- **R2.** El ejemplar podrá guardar un **inventario anterior** opcional (el del sello en papel, si existe) como dato histórico y descriptivo, buscable pero sin reglas de unicidad.
- **R3.** Cada ejemplar deberá tener estado físico (`bueno`, `regular`, `deteriorado`), procedencia (`compra`, `donacion`, `ministerio`, `otro`, con detalle opcional) y fecha de ingreso.
- **R4.** `cantidad_total` y `cantidad_disponible` de `libros` deberán derivarse de los ejemplares activos y de los préstamos, en la base de datos (regla 2). El cliente no los envía.
- **R5.** Cuando se registra un préstamo, el sistema deberá permitir elegir el ejemplar (o escanearlo, en la fase B). Un ejemplar prestado no podrá prestarse de nuevo.
- **R6.** La obra deberá tener clasificación **CDU simplificada**: una clase de una lista corta con **color** asignado (0–9, más *Literatura infantil y juvenil* separada de Literatura, como se usa en bibliotecas escolares) y un número CDU completo opcional (`82-3`, `574`). El color identifica la clase en la etiqueta del lomo, en el catálogo y en el OPAC, y es fijo: no cambia con el tema.
- **R7.** La existencia deberá mostrar una **signatura topográfica** calculada: CDU + 3 letras del autor en mayúscula + inicial del título (`82-3 HER m`). Deberá poder corregirse a mano.
- **R8.** La obra deberá tener campos pedagógicos:
  - nivel (uno o más de `inicial`, `primer_ciclo`, `segundo_ciclo`, `secundario`, `docentes`);
  - áreas (lista configurable);
  - género (`cuento`, `novela`, `poesia`, `teatro`, `historieta`, `informativo`, `biografia`, `otro`);
  - tipo de material (`libro`, `manual`, `revista`, `mapa`, `juego`, `dvd`, `otro`);
  - materias o palabras clave.
- **R9.** Las materias deberán salir de una **lista controlada** por biblioteca. Si se escribe una nueva, el sistema deberá sugerir las parecidas para evitar duplicados.
- **R10.** El OPAC deberá filtrar por nivel, área, género, tipo de material y clase CDU.
- **R11.** El sistema deberá migrar el catálogo existente sin pérdida. Cada `libros` con `cantidad_total = n` genera n ejemplares, con inventario nuevo generado y estado `bueno`. Los préstamos activos se asignan a un ejemplar. El inventario anterior queda vacío y se completa a mano si existe.

### Fase B — Etiquetas y escaneo
- **R12.** El sistema deberá imprimir en hoja A4 etiquetas de lomo (signatura + color de la clase CDU) y etiquetas de código de barras (Code 128 del inventario), para ejemplares elegidos o para los ingresados desde una fecha.
- **R13.** Cuando se escanea un inventario en Préstamos (lector USB, que funciona como teclado, o la cámara del celular), el sistema deberá:
  - si el ejemplar está disponible, ofrecer el préstamo;
  - si está prestado, ofrecer la devolución.
- **R14.** Si el código escaneado no existe en la biblioteca, el sistema deberá avisarlo sin cambiar nada.

### Fase C — Lotes, bajas e inventario anual
- **R15.** El sistema deberá permitir el **ingreso en serie** por ISBN: escanear, autocompletar (Google Books / Open Library) y confirmar, con número de inventario correlativo.
- **R16.** El sistema deberá permitir registrar un **lote de donación** (donante, fecha, observaciones) y asociarle sus ejemplares.
- **R17.** El sistema deberá importar ejemplares desde CSV, con las mismas reglas anti-fórmulas de la spec 002.
- **R18.** Los ejemplares no se borrarán: se darán de **baja** con motivo (`deterioro`, `extravio`, `no_devuelto`, `descarte`, `otro`) y fecha (mismo criterio que impresiones y pagos). Un ejemplar dado de baja no cuenta en el stock ni se presta.
- **R19.** El sistema deberá permitir un **recuento de inventario**: se escanea lo que está en el estante y el sistema lista los faltantes (ni presentes ni prestados) para revisar o dar de baja.
- **R20.** El sistema deberá exportar el **libro de inventario** (CSV con inventario, fecha de ingreso, título, autor, procedencia, estado y baja).

### Fase D — Recursos digitales
- **R21.** Una obra deberá poder tener **recursos digitales**: URL, formato (`libro_digital`, `audiolibro`, `pelicula`, `video`, `musica`, `podcast`, `sitio`, `juego`), fuente, licencia y acceso.
- **R22.** Los recursos digitales deberán usar la misma clasificación que los físicos (CDU y campos pedagógicos de la obra). En el OPAC, una búsqueda deberá devolver ambos juntos, cada uno con su ícono.
- **R23.** Cuando una obra tiene ejemplares y recursos digitales, el OPAC deberá mostrar una sola ficha con las dos opciones.
- **R24.** Los recursos digitales deberán ser **solo para socios**: personas con sesión iniciada y membresía en la biblioteca (`socio`, `estudiante` o `admin`). El OPAC público deberá mostrar la ficha con un candado ("Contenido para socios: iniciá sesión"), **sin la URL**. Los recursos no se prestan ni tienen stock.
- **R24b.** El admin de la biblioteca deberá poder **dar de alta y de baja socios** por email, con el mismo mecanismo que `asignar_membresia` pero limitado a su biblioteca y al rol `socio`.
- **R24c.** El panel admin deberá ofrecer un **reporte de emails de socios** descargable como `.txt`, para pegarlo en el cuadro "Compartir" de Google Drive y actualizar el acceso a los contenidos:
  - **Todos los socios activos**: un email por línea, separados por coma, para pegarlos de una vez.
  - **Cambios desde una fecha**: altas (a quién dar acceso) y bajas (a quién quitárselo), en dos secciones.
  - Solo los genera el admin de esa biblioteca y solo con los emails de **sus** socios. Es un dato personal (Ley 25.326): no se guarda copia, se descarga y listo.
- **R25.** La URL **nunca** deberá enviarse en listados ni fichas, ni siquiera a socios. Solo deberá entregarla la RPC `abrir_recurso(id)` a un socio, en el momento de abrirlo, en una pestaña nueva con `rel="noopener noreferrer"`. La URL deberá ser `https://`.
- **R26.** El sistema deberá permitir marcar un enlace como **roto**, a mano o al revisarlo, y listar los rotos para corregirlos.
- **R27.** El sistema deberá contar las **aperturas** de cada recurso, sin datos de quién lo abrió, para el dashboard.
- **R28.** Los archivos se alojan **fuera** de la app (Google Drive del bibliotecario u otro almacenamiento propio, o sitios oficiales). El formulario deberá recordar que el material tiene que ser legal (sitios oficiales, dominio público, Creative Commons o material con permiso de uso) y que los permisos de compartir del archivo se configuran en el almacenamiento (ver §3.3, límites).

### Fuera de alcance
- MARC21 / intercambio con catálogos nacionales.
- Alojar archivos (PDF, video) en Supabase Storage.
- Reservas de ejemplares o lista de espera.
- Préstamo de recursos digitales con DRM.
- **Cuotas o aportes voluntarios de socios (crowdfunding)**: idea para una spec futura. El rol `socio` de esta spec es la base.

## 3. Diseño

### 3.1 Esquema (fase A)
- `obras`, columnas nuevas:
  - `cdu_clase smallint check (0–9)`, `cdu text`;
  - `niveles text[]`, `areas text[]`, `materias text[]`;
  - `genero text`, `tipo_material text default 'libro'`.

  Son campos intelectuales y se comparten entre bibliotecas. Los edita quien hoy puede editar la obra (`puede_editar_obra`, spec 006 R18).
- `libros` (existencia), columna nueva: `signatura text`, calculada por la base si viene vacía.
- **Tabla nueva `ejemplares`:**
  - `id`, `biblioteca_id`, `libro_id` → `libros (id, biblioteca_id)`;
  - `inventario integer` generado por la base, con `unique (biblioteca_id, inventario)`;
  - `inventario_anterior text` (histórico, opcional);
  - `estado_fisico`, `procedencia`, `procedencia_detalle`, `lote_id`, `fecha_ingreso`;
  - `baja_motivo`, `baja_fecha`.

  Trigger de solo-anulación, igual que `pagos`.
- `prestamos.ejemplar_id` (nullable para préstamos históricos), con índice único parcial `(ejemplar_id) where estado in ('activo','vencido')`. Un ejemplar no puede estar prestado dos veces (R5): es la misma técnica que la agenda (R13 de la 007).
- **Stock (R4):** `cantidad_total` = ejemplares sin baja (por trigger sobre `ejemplares`). `cantidad_disponible` = total − préstamos activos. Se reemplazan los triggers actuales por uno que recalcula desde los hechos, en lugar de sumar y restar. Así el stock no puede desincronizarse (hoy hay 24 vencidos sin revisar).
- `areas_catalogo` y `materias_catalogo` por biblioteca: listas controladas (R9). Semilla de áreas: Prácticas del Lenguaje, Literatura, Literatura Infantil y Juvenil, Matemática, Ciencias Naturales, Ciencias Sociales, Formación Ética y Ciudadana, Educación Artística, Educación Física, Inglés, Educación Tecnológica y ESI.
- **CDU simplificada:** tabla fija `clases_cdu` (código, nombre, color hex) con 0 Generalidades, 1 Filosofía y Psicología, 2 Religión, 3 Ciencias Sociales, 5 Ciencias Naturales y Matemática, 6 Tecnología y Salud, 7 Arte y Deportes, 8 Literatura, 8-LIJ Literatura Infantil y Juvenil, 9 Historia, Geografía y Biografías. Paleta de 10 colores con contraste AA para texto blanco o negro.
- **Inventario (R1):** tabla `contadores_inventario (biblioteca_id, ultimo)`. Un trigger `before insert` en `ejemplares` hace `update … set ultimo = ultimo + 1 returning ultimo`: la fila se bloquea y dos altas simultáneas nunca obtienen el mismo número. Una `sequence` global no sirve, porque tiene huecos y no es por biblioteca. Se muestra con 6 dígitos (`000123`), que es lo que lleva el código de barras.
- RLS: `ejemplares` es solo para el admin. El OPAC no muestra inventarios, solo "n disponibles".

### 3.2 Esquema (fase C)
- Tabla `lotes` (donante, fecha, observaciones).
- `recuentos` / `recuento_items`: recuento abierto, ejemplares escaneados y resultado.

### 3.3 Esquema (fase D)
- **Tabla `recursos_digitales`:**
  - `id`, `biblioteca_id`, `obra_id`, `url check (url ~ '^https://')`;
  - `formato`, `fuente`, `licencia`, `acceso check in ('publico','docentes')`;
  - `estado_enlace` (`ok`, `roto`, `sin_revisar`), `revisado_en`, `aperturas int default 0`, `activo`.
- Sin columna `acceso`: todo recurso es para socios (R24).
- **La URL protegida en dos capas:**
  - **RLS:** el admin lee y escribe la tabla completa.
  - **Vista pública:** el OPAC usa la vista `recursos_digitales_publicos` (sin `url`), que muestra título, formato y obra para la ficha con candado.
  - **Privilegio de columna:** `revoke select (url)` a `anon` y `authenticated`, más `grant select` de las demás columnas. Ni un socio puede hacer `select url` directo.
- Rol nuevo `socio` en `membresias` (check ampliado), con `alta_en` y `baja_en`: la baja no borra la fila, para poder reportar "quitar acceso" (R24c). RPC `asignar_socio(email)` y `quitar_socio(email)` para el admin de la biblioteca (R24b).
- RPC `emails_socios(biblioteca, desde date default null)`, `security definer`: verifica `es_admin_de(biblioteca)` y devuelve `(email, alta_en, baja_en)` leyendo `auth.users`, que el cliente no puede leer. El `.txt` se arma en el navegador (función pura con tests).
- **Atajo recomendado en Drive:** crear un **Grupo de Google** (por ejemplo `socios-biblioteca@googlegroups.com`) y compartir la carpeta de contenidos con el grupo **una sola vez**. Después solo se actualizan los miembros del grupo pegando el mismo `.txt`, en lugar de cambiar los permisos archivo por archivo.
- RPC `abrir_recurso(id)`, `security definer`: verifica que quien llama sea socio, estudiante o admin de la biblioteca del recurso; suma 1 a `aperturas`; devuelve la URL.
- **Límite honesto (ninguna web puede evitarlo):** cuando un socio abre el recurso, su navegador recibe la URL y podría copiarla y compartirla. La app evita que la URL aparezca en el catálogo o en listados, pero la protección real del archivo depende del almacenamiento:
  - **Google Drive:** compartir el archivo **solo con cuentas específicas** o con un grupo, no con "cualquiera con el enlace". Si no, un enlace filtrado queda abierto para siempre.
  - **Alternativa futura:** Supabase Storage con **URLs firmadas que vencen** (por ejemplo, 2 horas) generadas por `abrir_recurso`. Es lo más robusto. Pero el plan gratuito tiene 1 GB de almacenamiento y egreso limitado: no alcanza para películas. Se deja para cuando haya fondos (¿el crowdfunding?).
- **Revisión de enlaces:** el navegador no puede comprobar URLs de otros sitios (CORS). Hay dos opciones:
  - (a) Marcar como roto a mano, más un botón "probar" que abre el enlace. Es la opción recomendada para la primera versión.
  - (b) Una Edge Function de Supabase que hace `HEAD` a cada URL. Requiere desplegar funciones, que hoy no usamos.

### 3.4 Frontend
- **Catalogación** se reorganiza en pestañas: *Obras*, *Ejemplares*, *Digitales*, *Inventario* y *Etiquetas* (fase B).
- **Ficha de obra:** datos bibliográficos, clasificación (CDU con buscador de clases), datos pedagógicos (chips) y, abajo, los ejemplares y los enlaces de esta biblioteca.
- **OPAC:** filtros por nivel, área, género, formato y clase CDU; un ícono por tipo; un botón "Abrir" para lo digital.
- **Escaneo:**
  - Lector USB: un input con foco que detecta Enter.
  - Cámara: API `BarcodeDetector` (Chrome / Android), con el input manual como respaldo donde no exista.
- **Etiquetas:** generación en el navegador (SVG Code 128) y `window.print()` con CSS de impresión. Se evalúa la dependencia `jsbarcode` (~30 KB) contra una implementación propia.
- Escrituras con `useCrud` y `services/` (spec 004). Todo con tests de funciones puras: signatura, CDU, correlativo de inventario, detección de faltantes.

### 3.5 Migración de datos (R11)
Es un archivo SQL nuevo e idempotente:
1. Por cada `libros`, crea `cantidad_total` ejemplares con inventario provisorio `P-000001…`, por biblioteca y en orden de alta.
2. Asigna a cada préstamo activo o vencido un ejemplar libre de su libro.
3. Verifica que el stock recalculado coincida con el actual. Si no coincide, aborta y lista las diferencias.

Después, el bibliotecario reemplaza los provisorios por los números reales del sello: a mano o con un CSV inventario_provisorio → inventario_real.

## 4. Tareas

**Fase A**
- [x] T1 SQL: columnas de clasificación en `obras`, `signatura` en `libros`, `ejemplares`, `prestamos.ejemplar_id`, triggers de stock recalculado, listas controladas, RLS.
- [x] T2 SQL: migración de datos (R11) con verificación de stock + tests en `tests/sql/90-catalogacion-008.sql`.
- [x] T3 Ficha de obra con CDU, signatura y datos pedagógicos; pestaña Ejemplares (alta con correlativo, estado, procedencia).
- [x] T4 Préstamos: elegir ejemplar.
- [x] T5 OPAC: filtros nuevos.

**Fase B**
- [x] T6 Etiquetas de lomo y de código de barras (A4, impresión).
- [x] T7 Escaneo en Préstamos (USB + cámara) para prestar o devolver.

**Fase C**
- [x] T8 Ingreso en serie por ISBN y lotes de donación; importación CSV de ejemplares.
- [x] T9 Bajas con motivo; recuento de inventario y faltantes; exportar libro de inventario.

**Fase D**
- [x] T10 SQL: `recursos_digitales`, RLS pública restringida, RPC `abrir_recurso`.
- [x] T11 Pestaña Digitales: alta, edición, marcar roto, lista de rotos. Pestaña Socios: alta y baja por email y **reporte `.txt` de emails** (todos, o altas y bajas desde una fecha).
- [x] T12 OPAC: ficha unificada físico + digital, botón Abrir, ícono por formato; aperturas en el Dashboard.

**Cierre**
- [x] T13 PRD (RF-23 a RF-28), AGENTS (modelo de datos, regla de stock recalculado), README de specs.

## 5. Criterios de aceptación

- [x] CA1 Tras la migración, cada libro tiene tantos ejemplares como `cantidad_total` y el stock recalculado coincide con el anterior. Consulta de verificación: 0 diferencias.
- [x] CA2 Prestar el ejemplar 0042 dos veces a la vez: la segunda vez falla (índice único), con mensaje claro.
- [x] CA3 Dar de baja un ejemplar baja `cantidad_total` en 1; el ejemplar sigue en el libro de inventario con su motivo.
- [x] CA4 *Martín Fierro* (CDU `82-1`, autor Hernández) muestra la signatura `82-1 HER m` con el color de la clase 8.
- [x] CA4b Dos altas de ejemplares simultáneas en la misma biblioteca reciben números distintos y consecutivos; otra biblioteca arranca en 000001.
- [x] CA5 En el OPAC, "2.º ciclo + Ciencias Naturales" devuelve libros y recursos digitales juntos.
- [x] CA6 Un visitante sin sesión ve la ficha de un recurso digital con candado, sin URL y sin inventarios. Un socio la abre con `abrir_recurso`. Un usuario con sesión pero sin membresía recibe un error. `select url from recursos_digitales` falla para cualquiera que no sea admin.
- [x] CA6b El reporte `.txt` de la biblioteca A trae solo los emails de sus socios activos. Con "desde el 1/3" separa altas y bajas. El admin de B no puede pedir los de A (la RPC falla).
- [x] CA7 Escanear un inventario prestado ofrece la devolución; escanear uno inexistente avisa y no escribe nada.
- [x] CA8 Un recuento con 3 ejemplares sin escanear y sin préstamo los lista como faltantes.
- [x] CA9 `npm run lint`, `npm test`, `npm run build` y `tests/sql/run.sh` pasan en CI.

## 6. Riesgos y rollback

| Riesgo | Mitigación |
|---|---|
| La migración de ejemplares desincroniza el stock | El stock pasa a recalcularse desde los hechos; las diferencias con el valor anterior se corrigen y quedan en `correcciones_stock_008` (solo super admin). Aborta sin tocar nada si un libro tiene más préstamos abiertos que ejemplares |
| Números de inventario reales distintos de los provisorios | Prefijo `P-` evidente + importación CSV de reemplazo |
| Préstamos viejos sin ejemplar | `ejemplar_id` nullable: los históricos quedan como están |
| Enlaces a material ilegal | Solo admins cargan; aviso en el formulario; solo socios acceden |
| Un socio comparte la URL de un archivo | Drive compartido solo con cuentas específicas (§3.3); a futuro, URLs firmadas que vencen |
| `BarcodeDetector` no está en todos los navegadores | Respaldo con lector USB o tipeo manual |
| Cambio grande en Catalogación | Cuatro fases, un PR (o dos) por fase. La fase A no rompe la app actual: `cantidad_total` sigue existiendo |

**Rollback:**
- Fase A: las tablas nuevas se pueden ignorar. Si los triggers nuevos fallan, se restauran los anteriores (están en las migraciones `…0300`).
- Fase D: es independiente; borrar `recursos_digitales` no afecta lo físico.

## 7. Decisiones (respuestas del 2026-12-19)

1. **Inventario:** nuevo, generado por la base y correlativo por biblioteca. El número viejo del sello, si existe, queda como `inventario_anterior` (histórico).
2. **CDU simplificada con colores**, con Literatura Infantil y Juvenil como clase propia.
3. **Áreas:** las de primaria, más Literatura y Literatura Infantil y Juvenil.
4. **Recursos digitales solo para socios** con login. La URL nunca aparece en el catálogo; el OPAC público muestra lo físico, y lo digital es el plus para socios. El aporte voluntario (crowdfunding) queda para otra spec.
5. **Lector de código de barras USB:** sí, por eso la fase B va temprano.
6. **Orden:** **A → B → D → C**.
   - A es la base que necesitan todas las demás.
   - B (lector y etiquetas) acelera el día a día enseguida.
   - D (digitales para socios) es el plus.
   - C (lotes, bajas, recuento) es administración de fondo, útil sobre todo al fin de año.

## 8. Notas de implementación (fase A)

Desvíos respecto del diseño, decididos al implementar:

- **Signatura:** la calcula la app (`signaturaSugerida()` en `src/services/catalogo.js`, con tests) cuando queda vacía, y se guarda en `libros.signatura`. No hay trigger.
- **Bajas de ejemplares** se adelantaron a la fase A (motivo obligatorio; no se deshacen; un ejemplar prestado solo se da de baja por extravío o no devuelto). Los ejemplares no se borran.
- **Stock recalculado:** `recalcular_stock(libro)` = ejemplares sin baja − préstamos no devueltos con ejemplar. El trigger `proteger_stock_libro` ignora cualquier stock que mande el cliente. `ajustar_disponibilidad_por_total` quedó sin efecto.
- **Migración:** si el stock recalculado difiere del anterior, se corrige y se registra en `correcciones_stock_008` en vez de abortar. Solo aborta si un libro tiene más préstamos abiertos que ejemplares.
- **Ejemplares migrados:** procedencia `desconocida`, fecha de ingreso = alta del libro; cada préstamo abierto recibe el primer ejemplar libre.
- **Préstamos:** se elige el ejemplar libre; el índice único parcial impide prestarlo dos veces.
- `useFeedback` ahora devuelve funciones estables (`useCallback`) para poder usarlas en efectos.

## 9. Notas de implementación (fase B)

- **Code 128 propio** (`src/lib/code128.js`, sin dependencias): juego C para inventarios de 6 dígitos (etiqueta más corta) y juego B para el resto. Contrastado bit a bit con `jsbarcode` y con tests. Se descartó la dependencia.
- **Etiquetas:** pestaña *Etiquetas* en Catalogación. Busca ejemplares sin baja ingresados desde una fecha o de un libro; se pueden destildar. Hoja A4 con 10 mm de margen: lomo 38 × 21 mm (5 por fila) y código 47,5 × 27 mm (4 por fila). `window.print()` imprime solo `.zona-impresion` (CSS en `src/index.css`), con colores.
- **Escaneo en Préstamos:** campo con foco para el lector USB (teclado + Enter) y botón *Cámara* solo donde existe `BarcodeDetector`. El escaneo solo lee: disponible → abre el formulario con libro y ejemplar elegidos; prestado → pide confirmar la devolución; dado de baja o inexistente → aviso, sin escribir nada.
- Las pestañas *Obras / Ejemplares / Digitales / Inventario* del diseño quedan para las fases D y C; por ahora: *Libros y ejemplares* y *Etiquetas*.

## 10. Notas de implementación (fase D)

- **URL protegida sin vista:** en lugar de la vista `recursos_digitales_publicos`, la tabla tiene RLS por fila (anon: activos; con sesión: activos o los de su biblioteca si es admin) y **privilegios por columna**: `url` no está en ningún `grant select`. Así, ni el admin hace `select url`. La URL solo la entregan `abrir_recurso()` (socios, cuenta la apertura) y `url_recurso()` (admin, para probar o editar; no cuenta).
- **Sin borrado:** un recurso se desactiva (`activo = false`) y se puede reactivar.
- **Socios:** `membresias` suma el rol `socio`, `alta_en` y `baja_en` (solo los socios tienen baja). `mis_membresias()` ya no devuelve bajas. Nuevas `es_socio_de()`, `asignar_socio()` (devuelve `alta`, `reactivado`, `ya_socio` o `ya_miembro`) y `quitar_socio()`.
- **Reporte `.txt`:** `emails_socios()` incluye a todos los que pueden abrir contenidos (socios, estudiantes y admins), porque todos necesitan acceso en Drive. Se arma en el navegador (`textoReporteSocios()`, con tests) y se descarga sin copia.
- **Pantalla:** *Socios* es un módulo propio del panel; *Digitales* es una pestaña de Catalogación. Quien inicia sesión como socio ya no ve "Acceso denegado": ve un aviso y el botón **Abrir** en el catálogo.
- **Abrir en pestaña nueva:** la pestaña se abre antes de pedir la URL (si no, el navegador la bloquea como emergente) y se le corta el `opener` (equivale a `rel="noopener noreferrer"`).
- **Pendiente para el Dashboard:** mostrar las aperturas por recurso (ya se cuentan; hoy se ven en la pestaña *Digitales*).

## 11. Notas de implementación (fase C)

- **Lotes de donación:** tabla `lotes` (donante, fecha, observaciones) y `ejemplares.lote_id`. `agregar_ejemplares()` suma `p_lote`: un ejemplar de un lote queda como donación, con el donante como detalle. La app manda `p_lote` solo cuando hay lote.
- **Ingreso en serie:** se escanea el ISBN.
  - Si el libro ya está en la biblioteca, se suma un ejemplar.
  - Si no, se busca primero en el catálogo compartido y después en Google Books / Open Library; se revisa y se confirma con Enter.
  - El foco vuelve al campo ISBN para el siguiente libro.
- **Recuento:** `recuentos` (uno abierto por biblioteca) y `recuento_items`.
  - `faltantes_recuento()` devuelve los ejemplares sin baja, sin préstamo abierto, ingresados antes del inicio y no escaneados.
  - Un recuento cerrado no admite escaneos ni se reabre.
  - Desde los faltantes se exporta un CSV o se da de baja por extravío.
- **Importación CSV (R17):** actualiza `inventario_anterior` y `estado_fisico` de ejemplares existentes, por número de inventario. Funciona de ida y vuelta con el libro de inventario exportado.
  - Es todo o nada.
  - Acepta `;` de Excel.
  - Quita el apóstrofo anti-fórmula de la exportación.
  - El alta masiva de libros por CSV queda fuera: para eso está el ingreso en serie.
- **Pendiente menor:** mostrar las aperturas de recursos digitales en el Dashboard (hoy se ven en Catalogación › Digitales).
