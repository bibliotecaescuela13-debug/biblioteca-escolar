# Spec 012 — Recursos digitales en lote y Préstamos destacado

- **Estado:** ✅ Completada
- **Prioridad:** Media
- **Depende de:** 008 fase D (recursos digitales)

## 1. Problema

- Cargar muchos recursos digitales (por ejemplo, una carpeta de Drive) obligaba a completar un formulario por cada uno.
- La pestaña Préstamos, la más usada cuando un lector espera, se perdía entre las demás.

## 2. Requisitos

- **R1.** Carga en lote: una línea por recurso con **título (etiqueta) + URL**, como mínimo. Se acepta pegar dos columnas desde una planilla (separadas por tabulación), o separar con «;», «|», «,» o espacio. También se puede abrir un archivo .csv, .tsv o .txt.
- **R2.** Vista previa por línea antes de cargar, con estos avisos: falta la URL, la URL no es https, falta el título, URL repetida en el lote, o ya hay un recurso con ese título (en este caso se carga igual).
- **R3.** Formato deducido de la URL (YouTube → video, Spotify → música o podcast, PDF → libro digital). Formato, clase CDU, niveles, áreas, fuente y licencia se pueden elegir una vez para todo el lote.
- **R4.** Plantilla descargable.
- **R5.** Préstamos va al lado del Dashboard, resaltado en rojo, en la computadora y en el celular.

## 3. Diseño

- `parseLoteDigital()` y `formatoDesdeUrl()` en `src/services/digitales.js`, con tests.
- `src/components/catalogacion/PanelLoteDigitales.jsx`.
- Sin SQL: cada recurso crea su obra y su fila con las mismas políticas RLS que la carga individual. La URL sigue protegida.

## 4. Tareas

- [x] T1 Parser y tests.
- [x] T2 Panel de lote en Catalogación › Digitales.
- [x] T3 Préstamos en rojo, al lado del Dashboard.
