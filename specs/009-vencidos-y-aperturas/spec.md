# Spec 009 — Préstamos vencidos por curso y aperturas digitales

- **Estado:** ✅ Completada
- **Prioridad:** Media
- **Depende de:** 007 (dashboard por año), 008 fase D (aperturas)

## 1. Problema

Los préstamos vencidos se veían solo resaltados en la lista. No había un aviso en el Dashboard ni una forma de avisar a cada docente qué libros deben sus estudiantes. Las aperturas de recursos digitales se contaban, pero solo aparecían en Catalogación › Digitales.

## 2. Requisitos

- **R1.** El Dashboard muestra una tarjeta "Vencidos": préstamos sin devolver con la fecha esperada ya pasada.
- **R2.** Los vencidos se agrupan por curso (grado y sección del estudiante; docentes y familias por separado). Para cada préstamo se muestra cuántos días de atraso lleva.
- **R3.** Cada grupo tiene un botón "Copiar recordatorio" que copia un texto listo para mandar al docente. El reporte completo se exporta a CSV.
- **R4.** En Préstamos se agrega el filtro "Solo vencidos", que los ordena del más atrasado al menos atrasado.
- **R5.** El Dashboard muestra el total de aperturas, las 10 más vistas y los recursos activos que nadie abrió.

## 3. Diseño

- Funciones puras en `src/services/vencidos.js`, con tests en `vencidos.test.js`.
- Componentes `src/components/dashboard/PrestamosVencidos.jsx` y `AperturasDigitales.jsx`.
- No hay cambios de SQL. Los datos ya llegan con el RLS vigente (solo admin).

## 4. Fuera de alcance

- Aperturas por año lectivo. Hoy es un total histórico; para separarlo por año haría falta una tabla de registro de aperturas.
- Envío automático de correos o WhatsApp.

## 5. Tareas

- [x] T1 Servicio `vencidos.js` y sus tests.
- [x] T2 Tarjeta y panel de vencidos por curso, con recordatorio y CSV.
- [x] T3 Filtro "Solo vencidos" en Préstamos.
- [x] T4 Panel de aperturas en el Dashboard.
