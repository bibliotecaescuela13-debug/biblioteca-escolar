# Spec 002 — Importación/exportación CSV segura

| Campo | Valor |
|---|---|
| Estado | ✅ Implementada |
| Fecha | 2026-12-17 |
| Requisitos PRD | RF-06, RF-11, RNF-03 |
| PR / commits | rama `waldev/inspiring-wright-i9ro7q` |

## 1. Contexto

- `src/lib/exportUtils.js` `exportToCSV` no neutraliza valores que empiezan con `= + - @`: **inyección CSV** al abrir en Excel/Sheets.
- `parseCSV` divide por `,` sin respetar comillas: "Pérez, Juan" rompe la fila.
- `ModuloUsuarios.importCsv` (`src/App.jsx`) inserta filas sin validar `tipo` ni campos obligatorios.
- `exportToCSV` usa `alert()` en lugar del sistema de toasts.

## 2. Requisitos (EARS)

- **R1.** Cuando se exporta un valor que comienza con `=`, `+`, `-`, `@`, tab o CR, el sistema deberá anteponer `'`.
- **R2.** El sistema deberá entrecomillar campos que contengan `,`, `"`, `\n` o `\r`.
- **R3.** El parser deberá respetar campos entrecomillados (RFC 4180) y finales de línea `\r\n`.
- **R4.** Si una fila importada no tiene `nombre` o su `tipo` no está en {docente, padre, estudiante}, entonces el sistema deberá rechazarla e informar el número de fila.
- **R5.** El sistema deberá importar solo columnas conocidas (lista blanca) e ignorar el resto.
- **R6.** Si no hay datos para exportar, el sistema deberá notificar mediante toast, no `alert()`.

### Fuera de alcance

- Importar archivos `.xlsx`.

## 3. Diseño

- `src/lib/exportUtils.js`: `escapeCsvValue(v)`, `parseCSV` con máquina de estados (dentro/fuera de comillas), `validateUsuarioRow(row, i)`.
- `exportToCSV` devuelve `false` si no hay datos; el llamador muestra el toast.
- Importación: validar todo → si hay errores, mostrar resumen y no insertar nada (todo o nada).

## 4. Tareas

- [x] T1 `escapeCsvValue` + uso en `exportToCSV`.
- [x] T2 Parser RFC 4180.
- [x] T3 Validación y lista blanca en importación de usuarios.
- [x] T4 Reemplazar `alert()` por toast.
- [x] T5 Tests unitarios (Vitest) de escape y parser.

## 5. Criterios de aceptación

- [ ] CA1 Exportar un usuario `=1+1` → la celda muestra `=1+1` como texto. *(escape cubierto por test; falta abrir el archivo en Excel)*
- [x] CA2 Importar `"Pérez, Juan",docente` → un usuario con nombre `Pérez, Juan`.
- [x] CA3 Importar fila con `tipo=alumno` → error "fila 2: tipo inválido", 0 inserciones.

## 6. Notas de implementación

- El parser detecta `;` como separador (Excel en configuración regional española) y quita el BOM.
- Contrapartida conocida (OWASP): un teléfono exportado como `+54…` aparece como `'+54…`. Es el precio de neutralizar fórmulas.
- Se agregó `package-lock.json` y el script `npm test` (Vitest).

## 7. Riesgos y rollback

Cambio solo de frontend; revertir el commit.
