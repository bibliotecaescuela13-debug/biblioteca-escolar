# PRD — Sistema de Gestión de Biblioteca Escolar

> Documento de Requisitos de Producto. Define **qué** se construye y **por qué**.
> El **cómo** de cada cambio vive en `specs/NNN-*/spec.md`.

| Campo | Valor |
|---|---|
| Estado | Vivo (se actualiza con cada spec aceptada) |
| Última revisión | 2026-12-17 |
| Responsable | Biblioteca escolar (administración única) |

## 1. Problema

La biblioteca escolar registra préstamos, servicios anexos (impresión, sala de video) y actividades de promoción de lectura en papel o planillas sueltas. Eso provoca:

- Stock de libros inconsistente (no se sabe cuántos ejemplares hay disponibles).
- Imposibilidad de producir estadísticas para la dirección.
- Pérdida de historial y datos duplicados de usuarios.

## 2. Objetivos

| ID | Objetivo | Métrica de éxito |
|---|---|---|
| O1 | Registrar un servicio en < 30 s | Formularios de ≤ 4 campos obligatorios |
| O2 | Stock de libros siempre consistente | 0 libros con `cantidad_disponible` < 0 o > `cantidad_total` |
| O3 | Catálogo consultable por la comunidad | OPAC público sin login |
| O4 | Reportes para la dirección | Exportación CSV por módulo y dashboard semanal |
| O5 | Datos personales protegidos | Solo el admin accede a tablas con datos personales (RLS) |

### No-objetivos

- Pagos en línea por impresiones.
- App móvil nativa.

## 3. Usuarios (actores)

| Actor | Autenticación | Puede |
|---|---|---|
| **Visitante** | Ninguna | Buscar en el catálogo (OPAC) |
| **Estudiante / comunidad** | Google OAuth | Lo mismo que el visitante (reservado para futuras funciones) |
| **Administrador/a (bibliotecario/a)** | Google OAuth + rol admin | CRUD completo de todos los módulos, exportaciones |

## 4. Requisitos funcionales

| ID | Módulo | Requisito | Estado |
|---|---|---|---|
| RF-01 | OPAC | Buscar libros por título, autor, ISBN o categoría sin iniciar sesión | ✅ |
| RF-02 | Catalogación | Alta/edición/baja de libros, con autocompletado por ISBN/título (Google Books, Open Library) | ✅ |
| RF-03 | Préstamos | Registrar préstamo, devolución y marcar vencidos | ✅ |
| RF-04 | Préstamos | Descontar/reponer stock automáticamente en la base de datos | ✅ (spec 001) |
| RF-05 | Usuarios | CRUD de docentes, padres y estudiantes | ✅ |
| RF-06 | Usuarios | Importación masiva desde CSV con validación | ✅ (spec 002) |
| RF-07 | Impresión | ~~Registro de copias B/N o color con costo opcional~~ | 🗄️ Reemplazado por RF-20/21 (spec 007); datos 2026 en archivo |
| RF-08 | Sala de video | ~~Registro de uso con propósito y horario~~ | 🗄️ Reemplazado por RF-18/19 (spec 007) |
| RF-09 | Lectura | ~~Gestión de talleres, clubes, eventos, presentaciones~~ | 🗄️ Reemplazado por RF-18/19 (spec 007) |
| RF-10 | Dashboard | Estadísticas por año lectivo (usos por servicio, grupo, docente y espacio; impresiones por mes; deudas) | ✅ (spec 007) |
| RF-11 | Exportación | CSV por módulo, seguro ante inyección de fórmulas | ✅ (spec 002) |
| RF-13 | Multi-biblioteca | Cada biblioteca con su URL (`/b/:slug`), tema, logo y datos aislados por RLS | ✅ (spec 006) |
| RF-14 | Super admin | Alta y desactivación de bibliotecas, asignación de admins, totales sin datos personales | ✅ (spec 006) |
| RF-15 | Catálogo compartido | Una ficha de obra por ISBN para todas las bibliotecas; cada una con sus ejemplares y stock | ✅ (spec 006) |
| RF-23 | Catalogación escolar | Ejemplares con inventario correlativo, CDU con colores, signatura, niveles, áreas, préstamo por ejemplar, filtros del OPAC, etiquetas A4, escaneo (USB/cámara), recursos digitales para socios, reporte de emails, lotes, ingreso en serie, recuento y libro de inventario | ✅ (spec 008) |
| RF-24 | Vencidos y aperturas | Préstamos vencidos por curso con recordatorio para docentes y CSV, filtro en Préstamos, aperturas digitales en el Dashboard | ✅ (spec 009) |
| RF-25 | Invitaciones | Asignar roles y socios por email antes del primer login; se aplican solos al entrar | ✅ (spec 010) |
| RF-26 | Catalogador rápido | Caja única (tu biblioteca → catálogo compartido → internet → a mano), sesión de carga, clasificación sugerida desde el propio catálogo y bandeja de fichas a completar | ✅ (spec 011) |
| RF-27 | Digitales en lote | Carga de recursos digitales por lote (título + URL por línea, pegado desde planilla o archivo) con vista previa | ✅ (spec 012) |
| RF-28 | Portal de la red | Portada con identidad de red: elegí tu biblioteca por localidad, "ir a mi biblioteca", búsqueda de un libro en toda la red con disponibilidad por escuela | ✅ (spec 013) |
| RF-16 | Roles | Roles por biblioteca en `membresias` (admin, estudiante); visitante sin fila | ✅ (spec 006) |
| RF-17 | Configuración | Año lectivo (uno abierto; cerrado = solo lectura), turnos y franjas, espacios, servicios, tarifas y tope de deuda por biblioteca | ✅ (spec 007) |
| RF-18 | Grupos | Grupos por año lectivo con docente a cargo y copia desde el año anterior | ✅ (spec 007) |
| RF-19 | Agenda | Reserva y registro de usos por espacio, sin superposición (la base lo impide), responsable siempre docente | ✅ (spec 007) |
| RF-20 | Impresión | Alta con importe calculado por la base según tarifa vigente; sin cargo con motivo; anulación con motivo | ✅ (spec 007) |
| RF-21 | Cobro | Cuenta corriente de docentes (sin corte anual), pagos y tope de deuda | ✅ (spec 007) |
| RF-22 | Archivo | Datos del formato anterior (2026) de solo lectura, consultables y exportables | ✅ (spec 007) |
| RF-12 | Roles | Admin(s) definidos en base de datos, no en código | ✅ (spec 003; desde spec 006 en `membresias`) |

## 5. Requisitos no funcionales

| ID | Atributo | Requisito |
|---|---|---|
| RNF-01 | Seguridad | Toda autorización se aplica con RLS en PostgreSQL; la UI solo oculta, nunca protege |
| RNF-02 | Integridad | Reglas de stock en triggers/constraints, no en el cliente |
| RNF-03 | Privacidad | Cumplir Ley 25.326 (datos personales, incluidos menores): mínimo dato necesario |
| RNF-04 | Rendimiento | Primera carga del panel admin < 3 s con 5 000 registros |
| RNF-05 | Usabilidad | Responsive; utilizable en la PC de la biblioteca y en celular |
| RNF-06 | Costo | Operable en planes gratuitos (Supabase Free + Netlify/Vercel) |
| RNF-07 | Mantenibilidad | Cada cambio tiene spec; lint, tests, build y pruebas SQL verificados en CI (spec 005) |

## 6. Restricciones técnicas

- Frontend: React 18 + Vite 5 + Tailwind 3 (SPA estática).
- Backend: Supabase (PostgreSQL + Auth + RLS). Sin servidor propio.
- Hosting: estático con fallback SPA (`netlify.toml`).

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un solo admin hardcodeado; si cambia el email, queda sin acceso | Spec 003 (tabla `roles`) |
| Pérdida de datos (plan free sin backups automáticos garantizados) | Exportación periódica + `pg_dump` mensual |
| Crecimiento de tablas degrada la carga completa | Paginación (spec futura) |

## 8. Roadmap

Ver el índice de `specs/README.md`.
