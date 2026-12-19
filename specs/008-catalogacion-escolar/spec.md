# Spec 008 — Catalogación escolar: ejemplares, clasificación y recursos digitales

| Campo | Valor |
|---|---|
| Estado | 📝 Propuesta |
| Fecha | 2026-12-19 |
| Depende de | Spec 006 (`obras` compartidas), 005 (migraciones y CI), 004 (`useCrud`) |
| Requisitos PRD | Amplía RF-02 y RF-15; nuevos RF-23 a RF-28 |
| PR / commits | — |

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
- **R1.** Cada copia física deberá ser un **ejemplar** con número de inventario, único por biblioteca.
- **R2.** El número de inventario deberá proponerse correlativo (último + 1) y podrá cambiarse a mano, para respetar la numeración existente en papel.
- **R3.** Cada ejemplar deberá tener estado físico (`bueno`, `regular`, `deteriorado`), procedencia (`compra`, `donacion`, `ministerio`, `otro`, con detalle opcional) y fecha de ingreso.
- **R4.** `cantidad_total` y `cantidad_disponible` de `libros` deberán derivarse de los ejemplares activos y de los préstamos, en la base de datos (regla 2). El cliente no los envía.
- **R5.** Cuando se registra un préstamo, el sistema deberá permitir elegir el ejemplar (o escanearlo, en la fase B). Un ejemplar prestado no podrá prestarse de nuevo.
- **R6.** La obra deberá tener clasificación **CDU**: clase principal elegida de una lista (0–9) y número completo opcional (`82-3`, `574`).
- **R7.** La existencia deberá mostrar una **signatura topográfica** calculada: CDU + 3 letras del autor en mayúscula + inicial del título (`82-3 HER m`). Deberá poder corregirse a mano.
- **R8.** La obra deberá tener campos pedagógicos:
  - nivel (uno o más de `inicial`, `primer_ciclo`, `segundo_ciclo`, `secundario`, `docentes`);
  - áreas (lista configurable);
  - género (`cuento`, `novela`, `poesia`, `teatro`, `historieta`, `informativo`, `biografia`, `otro`);
  - tipo de material (`libro`, `manual`, `revista`, `mapa`, `juego`, `dvd`, `otro`);
  - materias o palabras clave.
- **R9.** Las materias deberán salir de una **lista controlada** por biblioteca. Si se escribe una nueva, el sistema deberá sugerir las parecidas para evitar duplicados.
- **R10.** El OPAC deberá filtrar por nivel, área, género, tipo de material y clase CDU.
- **R11.** El sistema deberá migrar el catálogo existente sin pérdida. Cada `libros` con `cantidad_total = n` genera n ejemplares con inventario provisorio y estado `bueno`. Los préstamos activos se asignan a un ejemplar.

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
- **R24.** El acceso deberá ser `publico` (visible en el OPAC) o `docentes` (solo para miembros de la biblioteca). Los recursos digitales no se prestan ni tienen stock.
- **R25.** La URL deberá ser `https://` y solo deberá abrirse en una pestaña nueva, con `rel="noopener noreferrer"`.
- **R26.** El sistema deberá permitir marcar un enlace como **roto**, a mano o al revisarlo, y listar los rotos para corregirlos.
- **R27.** El sistema deberá contar las **aperturas** de cada recurso, sin datos de quién lo abrió, para el dashboard.
- **R28.** La biblioteca solo enlaza: **no aloja archivos**. Al cargar un recurso, el formulario deberá recordar que la fuente tiene que ser legal (sitios oficiales, dominio público, Creative Commons).

### Fuera de alcance
- MARC21 / intercambio con catálogos nacionales.
- Alojar archivos (PDF, video) en Supabase Storage.
- Reservas de ejemplares o lista de espera.
- Préstamo de recursos digitales con DRM.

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
  - `inventario text`, con `unique (biblioteca_id, inventario)`;
  - `estado_fisico`, `procedencia`, `procedencia_detalle`, `lote_id`, `fecha_ingreso`;
  - `baja_motivo`, `baja_fecha`.

  Trigger de solo-anulación, igual que `pagos`.
- `prestamos.ejemplar_id` (nullable para préstamos históricos), con índice único parcial `(ejemplar_id) where estado in ('activo','vencido')`. Un ejemplar no puede estar prestado dos veces (R5): es la misma técnica que la agenda (R13 de la 007).
- **Stock (R4):** `cantidad_total` = ejemplares sin baja (por trigger sobre `ejemplares`). `cantidad_disponible` = total − préstamos activos. Se reemplazan los triggers actuales por uno que recalcula desde los hechos, en lugar de sumar y restar. Así el stock no puede desincronizarse (hoy hay 24 vencidos sin revisar).
- `areas_catalogo` y `materias_catalogo` por biblioteca: listas controladas (R9). Las áreas traen una semilla con las de los NAP.
- RLS: `ejemplares` es solo para el admin. El OPAC no muestra inventarios, solo "n disponibles".

### 3.2 Esquema (fase C)
- Tabla `lotes` (donante, fecha, observaciones).
- `recuentos` / `recuento_items`: recuento abierto, ejemplares escaneados y resultado.

### 3.3 Esquema (fase D)
- **Tabla `recursos_digitales`:**
  - `id`, `biblioteca_id`, `obra_id`, `url check (url ~ '^https://')`;
  - `formato`, `fuente`, `licencia`, `acceso check in ('publico','docentes')`;
  - `estado_enlace` (`ok`, `roto`, `sin_revisar`), `revisado_en`, `aperturas int default 0`, `activo`.
- RLS:
  - `select` para `anon` **solo** si `acceso = 'publico' and activo` y la biblioteca está activa. No contiene datos personales: es una excepción a la regla 4, igual que `libros`.
  - El resto es del admin.
- RPC `abrir_recurso(id)`, `security definer`: suma 1 a `aperturas` y devuelve la URL, para que el contador no exija permiso de escritura al visitante.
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
- [ ] T1 SQL: columnas de clasificación en `obras`, `signatura` en `libros`, `ejemplares`, `prestamos.ejemplar_id`, triggers de stock recalculado, listas controladas, RLS.
- [ ] T2 SQL: migración de datos (R11) con verificación de stock + tests en `tests/sql/90-catalogacion-008.sql`.
- [ ] T3 Ficha de obra con CDU, signatura y datos pedagógicos; pestaña Ejemplares (alta con correlativo, estado, procedencia).
- [ ] T4 Préstamos: elegir ejemplar.
- [ ] T5 OPAC: filtros nuevos.

**Fase B**
- [ ] T6 Etiquetas de lomo y de código de barras (A4, impresión).
- [ ] T7 Escaneo en Préstamos (USB + cámara) para prestar o devolver.

**Fase C**
- [ ] T8 Ingreso en serie por ISBN y lotes de donación; importación CSV de ejemplares.
- [ ] T9 Bajas con motivo; recuento de inventario y faltantes; exportar libro de inventario.

**Fase D**
- [ ] T10 SQL: `recursos_digitales`, RLS pública restringida, RPC `abrir_recurso`.
- [ ] T11 Pestaña Digitales: alta, edición, marcar roto, lista de rotos.
- [ ] T12 OPAC: ficha unificada físico + digital, botón Abrir, ícono por formato; aperturas en el Dashboard.

**Cierre**
- [ ] T13 PRD (RF-23 a RF-28), AGENTS (modelo de datos, regla de stock recalculado), README de specs.

## 5. Criterios de aceptación

- [ ] CA1 Tras la migración, cada libro tiene tantos ejemplares como `cantidad_total` y el stock recalculado coincide con el anterior. Consulta de verificación: 0 diferencias.
- [ ] CA2 Prestar el ejemplar 0042 dos veces a la vez: la segunda vez falla (índice único), con mensaje claro.
- [ ] CA3 Dar de baja un ejemplar baja `cantidad_total` en 1; el ejemplar sigue en el libro de inventario con su motivo.
- [ ] CA4 *Martín Fierro* (CDU `82-1`, autor Hernández) muestra la signatura `82-1 HER m`.
- [ ] CA5 En el OPAC, "2.º ciclo + Ciencias Naturales" devuelve libros y recursos digitales juntos.
- [ ] CA6 Un visitante sin sesión ve un recurso `publico` pero no uno `docentes`, ni ningún inventario.
- [ ] CA7 Escanear un inventario prestado ofrece la devolución; escanear uno inexistente avisa y no escribe nada.
- [ ] CA8 Un recuento con 3 ejemplares sin escanear y sin préstamo los lista como faltantes.
- [ ] CA9 `npm run lint`, `npm test`, `npm run build` y `tests/sql/run.sh` pasan en CI.

## 6. Riesgos y rollback

| Riesgo | Mitigación |
|---|---|
| La migración de ejemplares desincroniza el stock | Verificación en la misma transacción: si no coincide, aborta. Prueba antes con datos reales copiados (CSV) en el Postgres local |
| Números de inventario reales distintos de los provisorios | Prefijo `P-` evidente + importación CSV de reemplazo |
| Préstamos viejos sin ejemplar | `ejemplar_id` nullable: los históricos quedan como están |
| Enlaces a material ilegal | Solo admins cargan; aviso en el formulario; acceso `docentes` por defecto (a confirmar) |
| `BarcodeDetector` no está en todos los navegadores | Respaldo con lector USB o tipeo manual |
| Cambio grande en Catalogación | Cuatro fases, un PR (o dos) por fase. La fase A no rompe la app actual: `cantidad_total` sigue existiendo |

**Rollback:**
- Fase A: las tablas nuevas se pueden ignorar. Si los triggers nuevos fallan, se restauran los anteriores (están en las migraciones `…0300`).
- Fase D: es independiente; borrar `recursos_digitales` no afecta lo físico.

## 7. Preguntas abiertas

1. ¿Los libros ya tienen **número de inventario real** (sello) que haya que respetar, o se puede numerar de nuevo desde 1?
2. ¿Usan **CDU** completa, CDU simplificada por colores, o ninguna todavía?
3. ¿Qué **áreas** cargamos como semilla: las de primaria (Prácticas del Lenguaje, Matemática, Ciencias Naturales, Ciencias Sociales, Formación Ética y Ciudadana, Educación Artística, Educación Física, Inglés, Educación Tecnológica, ESI)?
4. Los recursos digitales nuevos, ¿arrancan como `publico` o como `docentes`?
5. ¿Tienen o piensan comprar un **lector de código de barras USB**? Si no, el escaneo se prioriza con la cámara del celular.
6. Orden de las fases: ¿A → D → B → C (lo digital antes que las etiquetas), o A → B → C → D?
