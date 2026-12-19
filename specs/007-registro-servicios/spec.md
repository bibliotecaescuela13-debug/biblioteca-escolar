# Spec 007 — Registro y reserva estandarizados de servicios

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada (2026-12-19) — SQL fases 1, 2 y 3 aplicado en producción |
| Fecha | 2026-12-18 |
| Depende de | Spec 006 (todo nace con `biblioteca_id`) |
| Requisitos PRD | Reemplaza RF-07, RF-08, RF-09; nuevos RF-17 a RF-22 |
| PR / commits | — |

## 1. Contexto

Hoy cada servicio guarda lo mismo de forma distinta:

| Tabla | Quién | Cuándo | Qué |
|---|---|---|---|
| `servicios_impresion` | una persona | fecha + hora | copias, tipo, costo |
| `servicios_video` | una persona | fecha + hora inicio/fin | propósito, duración |
| `actividades_lectura` | texto libre `responsable` | fecha | nombre, tipo, n° participantes |

Faltan el **grupo** (4° B), la **franja horaria** y las **reservas**, y no hay estadísticas comparables entre servicios. La impresión registra un costo pero no si se pagó.

### Decisiones tomadas (con la biblioteca, 2026-12-18)

| Tema | Decisión |
|---|---|
| Registro o reserva | **Ambos**: un uso puede reservarse antes y confirmarse después |
| Ocupación | **Un grupo por espacio y franja** |
| Grupos | **Por año lectivo** (4° B 2026 ≠ 4° B 2027) |
| Turnos | **Configurables por escuela** (hoy dos: mañana y tarde) |
| Responsable | **Siempre un docente** |
| Impresión | **Individual**, con **cobro organizado**; mayormente docentes, a veces comunidad |
| Datos viejos | **Se archivan**; cada año lectivo es un **ejercicio** nuevo |
| Deuda de docentes | **Con tope** configurable por biblioteca |
| Impresión sin cargo | La autoriza **el bibliotecario** (rol `admin`) |
| Horario de servicio (Escuela 13) | **8:00 a 12:00** |

## 2. Requisitos (EARS)

### Año lectivo (ejercicio)
- **R1.** El sistema deberá registrar años lectivos por biblioteca con estado `abierto` o `cerrado`; deberá haber como máximo uno abierto por biblioteca.
- **R2.** Todo grupo, reserva, registro e impresión deberá pertenecer a un año lectivo.
- **R3.** Mientras un año lectivo está cerrado, el sistema deberá rechazar altas, ediciones y bajas de sus datos (solo lectura y exportación).
- **R4.** Cuando se abre un año nuevo, el sistema deberá ofrecer copiar turnos, franjas y la lista de grupos del año anterior (con el grado avanzado un año, editable antes de confirmar).
- **R5.** Si se intenta cerrar un año con impresiones impagas, entonces el sistema deberá advertirlo y exigir confirmación; las deudas pasan como saldo inicial al año nuevo.

### Configuración por escuela
- **R6.** Cada biblioteca deberá definir sus **turnos** (nombre, orden) y sus **franjas horarias** por turno (nombre, hora de inicio, hora de fin), sin franjas superpuestas dentro de un turno.
- **R7.** Cada biblioteca deberá definir sus **espacios** (sala de lectura, sala de video…) y sus **servicios** (lectura, video, taller…), con un CRUD; los servicios se pueden desactivar pero no borrar si tienen registros.

### Grupos
- **R8.** El sistema deberá permitir CRUD de grupos con: tipo (`grado`, `especial`, `contingente_externo`), grado, sección, turno, nombre visible, docente a cargo y cantidad estimada de integrantes.
- **R9.** El nombre de un grupo deberá ser único por biblioteca y año lectivo.

### Reservas y registros
- **R10.** Cada uso deberá registrar: fecha, franja, espacio, servicio, grupo, docente responsable, cantidad de asistentes y observaciones.
- **R11.** El docente responsable deberá ser un usuario con `tipo = 'docente'` de la misma biblioteca.
- **R12.** Un uso deberá tener estado `reservado`, `realizado`, `cancelado` o `ausente` (reservado pero no vino).
- **R13.** Si se intenta reservar o registrar un espacio en una fecha y franja ya ocupada por otro uso no cancelado, entonces la base de datos deberá rechazarlo.
- **R14.** Si la fecha de un uso cae fuera del año lectivo o la franja no pertenece a un turno de la biblioteca, entonces el sistema deberá rechazarlo.
- **R15.** Cuando pasa la fecha de una reserva, el sistema deberá mostrarla como "pendiente de confirmar" hasta que se marque `realizado` o `ausente`.

### Impresión y cobro
- **R16.** Cada impresión deberá registrar: fecha, solicitante (usuario: docente o comunidad), copias, tipo (B/N, color), tarifa aplicada, importe y estado de pago.
- **R17.** Cada biblioteca deberá definir **tarifas** por tipo de impresión y tipo de usuario, con vigencia; el importe se calcula con la tarifa vigente y queda congelado en el registro.
- **R18.** Las impresiones de **docentes** deberán poder acumularse en una **cuenta corriente** y saldarse con un pago posterior; las de la **comunidad** deberán cobrarse en el momento.
- **R19.** El sistema deberá registrar pagos (fecha, usuario, importe, medio: efectivo o transferencia) y mostrar el saldo de cada usuario.
- **R20.** El sistema deberá permitir que un `admin` (bibliotecario/a) registre impresiones sin cargo (ej.: material institucional), con motivo obligatorio.
- **R20b.** Cada biblioteca deberá definir un **tope de deuda** para docentes. Si una impresión a cuenta corriente haría superar el tope, entonces el sistema deberá rechazarla e informar el saldo actual; el docente puede imprimir pagando en el momento.

### Consultas
- **R21.** El sistema deberá mostrar una **agenda semanal** por espacio (franjas × días) con reservas y registros.
- **R22.** El sistema deberá producir estadísticas por año lectivo: usos por servicio, grupo, docente y espacio; copias e importes por mes; deudas pendientes. Exportables a CSV.

### Fuera de alcance

- Lista nominal de alumnos presentes por uso (se registra la cantidad). La tabla `asistencia_lectura` se archiva.
- Reservas hechas por los propios docentes desde su cuenta (las carga la biblioteca). Posible spec futura.
- Pagos en línea o facturación electrónica.
- Recurrencias ("todos los martes en 2ª hora") — posible spec futura; R13 ya las haría seguras.

## 3. Diseño

### 3.1 Modelo de datos

```
anios_lectivos ─┬─ turnos ── franjas_horarias
                ├─ grupos
                ├─ usos ──────── espacios, servicios, franjas_horarias, grupos, usuarios(docente)
                ├─ impresiones ─ tarifas, usuarios
                └─ pagos ─────── usuarios
```

Todas las tablas llevan `biblioteca_id` (spec 006). Turnos, franjas, espacios y servicios pertenecen a la biblioteca; grupos, usos, impresiones y pagos además al año lectivo.

```sql
create table anios_lectivos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null references bibliotecas(id),
  anio integer not null,
  fecha_inicio date not null,
  fecha_fin date not null check (fecha_fin > fecha_inicio),
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  unique (biblioteca_id, anio)
);
create unique index un_anio_abierto on anios_lectivos (biblioteca_id) where estado = 'abierto';  -- R1

create extension if not exists btree_gist;  -- necesaria para el EXCLUDE con uuid

create table franjas_horarias (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  turno_id uuid not null references turnos(id),
  nombre text not null,            -- "2ª hora"
  hora_inicio time not null,
  hora_fin time not null check (hora_fin > hora_inicio),
  orden integer not null,
  exclude using gist (turno_id with =, tsrange('2000-01-01'::date + hora_inicio, '2000-01-01'::date + hora_fin) with &&)  -- R6
);

create table usos (
  id uuid primary key default gen_random_uuid(),
  biblioteca_id uuid not null,
  anio_lectivo_id uuid not null references anios_lectivos(id),
  fecha date not null,
  franja_id uuid not null references franjas_horarias(id),
  espacio_id uuid not null references espacios(id),
  servicio_id uuid not null references servicios(id),
  grupo_id uuid not null references grupos(id),
  docente_id uuid not null references usuarios(id),
  asistentes integer check (asistentes >= 0),
  estado text not null default 'reservado' check (estado in ('reservado', 'realizado', 'cancelado', 'ausente')),
  observaciones text,
  created_at timestamptz not null default now()
);
create unique index un_grupo_por_franja on usos (espacio_id, fecha, franja_id) where estado <> 'cancelado';  -- R13
```

- R13 lo impone un **índice único parcial**: dos reservas simultáneas del mismo espacio y franja no pueden pasar ni aunque dos personas aprieten "Guardar" a la vez.
- R3, R11 y R14 se validan con un trigger `validar_uso()` (año abierto, docente con `tipo = 'docente'`, fecha dentro del año, franja de la biblioteca).
- R20b: `bibliotecas.tope_deuda_docente numeric(10,2) not null default 0` (0 = sin cuenta corriente); lo valida el trigger `validar_impresion()` en la base, no la pantalla.
- Impresión: `tarifas (tipo_impresion, tipo_usuario, precio, vigente_desde)`; `impresiones (…, tarifa_id, importe numeric(10,2), sin_cargo boolean, motivo_sin_cargo, pagada boolean)`; `pagos (usuario_id, fecha, importe, medio)`. El saldo es una vista (`security_invoker = true`): impresiones impagas − pagos.

### 3.2 Archivado (R3, migración de datos viejos)

- Las tablas actuales `servicios_impresion`, `servicios_video`, `actividades_lectura` y `asistencia_lectura` se **renombran** con prefijo `archivo_2026_` y quedan de solo lectura (políticas solo `select` para admins). No se convierten al formato nuevo.
- El dashboard muestra el archivo como "Año 2026 (formato anterior)", exportable a CSV.

### 3.3 Frontend

| Pantalla | Contenido |
|---|---|
| **Configuración** (nuevo) | Años lectivos (abrir/cerrar), turnos y franjas, espacios, servicios, tarifas |
| **Grupos** (nuevo) | CRUD por año lectivo; copiar del año anterior (R4) |
| **Agenda** (reemplaza Sala Video y Lectura) | Grilla semana × franjas por espacio; clic en celda libre = reservar; clic en reserva = confirmar/cancelar/ausente |
| **Impresión** (renovado) | Alta rápida con importe calculado; cuenta corriente por usuario; registrar pago |
| **Dashboard** | Estadísticas de R22 con selector de año |

Selector de año lectivo en el encabezado: el año cerrado se ve en gris y deshabilita los formularios (la base igual lo impide, R3).

## 4. Tareas

- [x] T1 SQL: años lectivos, turnos, franjas, espacios, servicios (con restricciones R1, R6).
- [x] T2 SQL: grupos, usos, índice único parcial, trigger `validar_uso()`.
- [x] T3 SQL: tarifas, impresiones, pagos, vista de saldos.
- [x] T4 SQL: archivar tablas viejas (`supabase-migration-007-fase3-archivo.sql`: `archivo_2026_*` de solo lectura, sin FKs a usuarios; pantallas viejas eliminadas); [x] semilla para Mariano Moreno: año 2027, turno mañana con franjas de 8:00 a 12:00 (ver §7), turno tarde vacío para completar.
- [x] T5 Tests SQL: doble reserva rechazada (R13), escritura en año cerrado rechazada (R3), docente no-docente rechazado (R11), importe congelado al cambiar tarifa (R17).
- [x] T6 Pantalla Configuración. *(año lectivo, turnos y franjas, espacios, servicios, precios y tope)*
- [x] T7 Pantalla Grupos con copia del año anterior. *(grado +1, nombre recalculado si era automático, sin docentes, se destildan los que egresan)*
- [x] T8 Agenda semanal. *(por espacio, lunes a viernes; franjas libres como atajos + otro horario; pendiente de confirmar, realizado, no vino, cancelar)*
- [x] T9 Impresión con cobro y cuenta corriente (`ModuloCobro`, `services/impresiones.js`).
- [x] T10 Dashboard por año lectivo y exportaciones (`EstadisticasAnio`, `services/estadisticas.js`): usos por servicio, grupo, docente y espacio; impresiones por mes; deudas; CSV de cada tabla y del detalle. El archivo 2026 (CA7) va con T4.
- [x] T11 Actualizar `PRD.md` y `AGENTS.md` (regla: todo dato operativo lleva `anio_lectivo_id`; un año cerrado no se modifica).

## 5. Criterios de aceptación

- [x] CA1 Reservar la sala de video para 4° B el jueves en 2ª hora y, en otra pestaña, para 5° A en la misma franja: la segunda falla con mensaje claro.
- [x] CA2 Cancelar la primera reserva permite tomar la franja.
- [x] CA3 Cerrar 2027 con una deuda de un docente: advierte; tras confirmar, la deuda sigue cobrable en 2028 (saldo sin corte anual, ver §5 bis) y no se puede editar nada de 2027.
- [x] CA3b Con tope de $5.000 y saldo de $4.800, una impresión a cuenta de $300 se rechaza mostrando el saldo; la misma impresión pagada en el momento se acepta.
- [x] CA4 Cambiar la tarifa color no cambia el importe de impresiones anteriores. *(CA3, CA3b y CA4 en `tests/sql/60-servicios-007.sql`)*
- [x] CA5 Una escuela con un solo turno y otra con tres pueden configurarse sin cambios de código. *(turnos y franjas son datos en Configuración)*
- [x] CA6 Estadística "usos por grupo" de 2027 coincide con la cuenta manual de la agenda.
- [x] CA7 Los datos de 2026 se ven y exportan desde el archivo.
- [x] CA8 `npm test` y `npm run build` sin errores.

## 5 bis. Notas de implementación — fase 1 (esquema)

- `supabase-migration-007-fase1-esquema.sql` solo **agrega**: la app actual sigue con `servicios_impresion`, `servicios_video` y `actividades_lectura`. El archivado (T4) se hace en el PR que reemplaza esas pantallas, para no romperlas antes.
- **Saldo sin corte anual:** la deuda es por persona y no por año; al cerrar un año no hay que copiar saldos iniciales y la deuda sigue cobrable en el año nuevo (R5, CA3).
- **Dinero inmutable:** impresiones y pagos no se editan ni se borran (no hay política de `delete`); se anulan con motivo obligatorio.
- **El precio lo pone la base:** el trigger `calcular_impresion()` ignora `importe`/`precio_unitario` del cliente, usa la tarifa vigente a la fecha y congela el valor (R17, CA4). Sin tarifa cargada solo se aceptan impresiones sin cargo.
- `fijar_tope_deuda(biblioteca, monto)`: el admin fija el tope de su biblioteca sin poder editar el resto de `bibliotecas` (eso es del super admin).
- Todas las FKs son compuestas `(x_id, biblioteca_id)`: un uso no puede apuntar a un espacio, grupo o docente de otra biblioteca.
- Semilla Mariano Moreno: año 2027 (01/03 al 17/12, provisorio), turnos Mañana (4 módulos de 1 h, 8 a 12) y Tarde (vacío), salas de lectura y video, servicios Lectura, Video y Taller. Sin tarifas ni tope (preguntas abiertas 1 y 4).
- Test `tests/sql/60-servicios-007.sql`: CA1, CA2, CA3, CA3b, CA4 y R1, R3, R5, R6, R9, R11, R13, R14, R17–R20b, más aislación con un admin de otra biblioteca. Mutación verificada: debilitar el índice de R13 hace fallar el test.

## 6. Riesgos y rollback

| Riesgo | Mitigación |
|---|---|
| Más pantallas y configuración inicial que hoy | Asistente de "nuevo año" (R4) y semilla con valores por defecto |
| Archivar corta la continuidad de estadísticas 2026 → 2027 | El archivo se exporta igual; la comparación interanual empieza en 2028 |
| Manejo de dinero sin auditoría | Pagos e impresiones no se borran: se anulan con motivo (posible mejora: tabla de auditoría) |
| Empezar a mitad del ciclo lectivo | Implementar y probar en el receso; abrir 2027 en marzo con el sistema nuevo |

**Rollback:** el esquema nuevo convive con las tablas archivadas; si falla antes de marzo, se renombran las tablas `archivo_2026_*` a sus nombres originales y se publica el frontend anterior.

## 7. Preguntas abiertas

Resueltas el 2026-12-18: tope de deuda **sí** (R20b), sin cargo **lo autoriza el bibliotecario** (R20), horario **8:00 a 12:00**.

Pendientes (no bloquean la implementación; se cargan desde Configuración):

1. Monto del tope de deuda (la semilla deja $0 hasta que se defina).
2. Duración de las franjas entre 8 y 12. La semilla propone 4 módulos de 1 hora (8–9, 9–10, 10–11, 11–12); se ajustan si son módulos de 40 minutos o hay recreos.
3. Horario del turno tarde (la escuela tiene dos turnos).
4. Fechas de inicio y fin del ciclo 2027.

## 8. Estimación

| Bloque | Tamaño |
|---|---|
| SQL + tests (T1–T5) | Grande |
| Configuración y grupos | Mediano |
| Agenda | Mediano |
| Impresión y cobro | Mediano |
| Total | 4–5 PR; conviene tenerlo listo antes de marzo 2027 |


## 8. Cierre

PRs: #23 Configuración, #24 Grupos, #25 Agenda, #26 Impresión y cobro, #27 Dashboard, #28 Archivo 2026.
Pendiente fuera de alcance: cargar tarifas reales; vista para estudiantes/docentes de sus propios usos y deudas.
