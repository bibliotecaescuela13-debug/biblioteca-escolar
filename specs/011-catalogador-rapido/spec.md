# Spec 011 — Catalogador rápido

- **Estado:** ✅ Completada (fase 1)
- **Prioridad:** Alta
- **Depende de:** 006 (catálogo compartido `obras`), 008 (clasificación, ejemplares)

## 1. Problema

Cargar un libro exige abrir un formulario largo, buscar la obra, completar la clasificación y guardar. Esto se repite con cada libro de una donación o de una caja de manuales. La meta es que el catalogador haga **un gesto por libro** y la app ponga el resto.

Restricción del proyecto: todo **gratis**, sin servicios pagos ni claves de IA.

## 2. Requisitos

- **R1. Una sola caja.** Se escribe o escanea lo que se tenga: ISBN, título o autor. Los resultados llegan en este orden:
  1. **Tu biblioteca:** se suma un ejemplar con un clic. Evita duplicados; tolera tildes, mayúsculas y orden de palabras.
  2. **Catálogo compartido** de la red de bibliotecas: se usa la ficha y la clasificación de otra escuela.
  3. **Internet** (Google Books y Open Library): solo si no aparece antes, o a pedido.
  4. **Carga a mano** con lo escrito.
- **R2. Sesión de carga.** Se fijan una vez la procedencia, la cantidad, la ubicación, la clase CDU, los niveles, las áreas y el tipo de material. Se aplican a cada libro de la tanda y se recuerdan en el navegador.
- **R3. Sugerencias desde el propio catálogo.** Para una ficha nueva se propone la clasificación más usada en libros parecidos de la misma biblioteca (mismo autor o título similar), mostrando en cuántos libros se basa. Sin IA: decide el criterio de la casa.
- **R4. Confirmar antes de guardar.** Toda ficha se ve y se puede corregir antes de grabarse. Enter guarda y vuelve el foco a la caja.
- **R5. Bandeja "a completar".** Se listan los libros sin clase CDU, sin autor o sin nivel, con un acceso directo para editarlos.
- **R6.** No hay cambios de esquema. El stock sigue en la base (`agregar_ejemplares`) y la ficha compartida respeta `puede_editar_obra` (R18 de la 006).

## 3. Diseño

- `src/services/catalogarRapido.js`: funciones puras (normalizar, similitud, búsqueda local, sugerencia, combinación de ficha, bandeja) con tests, y `catalogar()`.
- `src/components/catalogacion/PanelCatalogarRapido.jsx`: nueva pestaña **Catalogar** en Catalogación.
- `buscarObras` busca también por autor.

## 4. Fuera de alcance (fases siguientes, todas gratis)

- Importador de planillas con mapeo de columnas y plantillas.
- Biblioteca Nacional de España (trae CDU) y Archive.org como fuentes externas, vía Edge Function.
- OCR de portadilla en el navegador (Tesseract.js).
- Importación MARC21 o Aguapey.

## 5. Tareas

- [x] T1 Servicio puro con tests.
- [x] T2 Panel con sesión, caja única, resultados, confirmación y bandeja.
- [x] T3 Búsqueda de obras compartidas por título o autor.
- [x] T4 Etiqueta visible y ayuda en cada campo (`Campo`). Al escribir el número CDU se deduce la clase (82-3 → 8).
- [x] T5 Corrección: `agregar_ejemplares()` fallaba sin lote ni detalle (*record "l" is not assigned yet*), un bug de la 008 fase C. Migración `20261201001800` y prueba `99b`.
