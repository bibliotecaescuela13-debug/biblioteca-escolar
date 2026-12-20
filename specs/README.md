# Spec-Driven Development (SDD)

Cada cambio no trivial se **especifica antes de programarse**. La spec es la fuente de verdad; el código es su implementación.

```
PRD.md (qué y por qué, del producto)
   └── specs/NNN-nombre/spec.md (qué, cómo y tareas, de un cambio)
           └── código + commits que citan "spec NNN"
```

## Flujo

1. **Proponer**: copiar `specs/_plantilla/spec.md` a `specs/NNN-nombre-corto/spec.md`. Estado `Propuesta`.
2. **Especificar**: completar requisitos (notación EARS), diseño y tareas.
3. **Aprobar**: revisión humana → estado `Aprobada`.
4. **Implementar**: estado `En curso`. Marcar tareas `[x]`. Los commits referencian la spec: `fix(csv): escapar fórmulas (spec 002)`.
5. **Cerrar**: verificar criterios de aceptación → estado `Implementada`. Actualizar la tabla de `PRD.md`.

Un cambio es "trivial" (no requiere spec) si es un typo, estilo visual menor o actualización de dependencia sin cambio de comportamiento.

## Notación EARS para requisitos

| Patrón | Plantilla |
|---|---|
| Ubicuo | El sistema **deberá** … |
| Evento | **Cuando** <evento>, el sistema **deberá** … |
| Estado | **Mientras** <estado>, el sistema **deberá** … |
| Indeseado | **Si** <condición no deseada>, **entonces** el sistema **deberá** … |
| Opcional | **Donde** <característica esté presente>, el sistema **deberá** … |

## Índice

| Nº | Spec | Estado | Prioridad |
|---|---|---|---|
| 001 | [Seguridad RLS e integridad de stock](001-seguridad-rls-y-stock/spec.md) | ✅ Implementada | — |
| 002 | [Importación/exportación CSV segura](002-csv-seguro/spec.md) | ✅ Implementada | — |
| 003 | [Roles en base de datos](003-roles-en-base-de-datos/spec.md) | 🧪 SQL aplicado, falta deploy | — |
| 004 | [Modularización del frontend](004-modularizacion-frontend/spec.md) | ✅ Implementada | — |
| 005 | [Migraciones versionadas y CI](005-migraciones-y-ci/spec.md) | ✅ Implementada | — |
| 006 | [Multi-biblioteca con super admin](006-multi-biblioteca/spec.md) | ✅ Implementada | — |
| 007 | [Registro y reserva estandarizados de servicios](007-registro-servicios/spec.md) | ✅ Implementada | — |
| 008 | [Catalogación escolar: ejemplares, clasificación y recursos digitales](008-catalogacion-escolar/spec.md) | ✅ Completada | Alta |
| 009 | [Préstamos vencidos por curso y aperturas digitales](009-vencidos-y-aperturas/spec.md) | ✅ Completada | Media |
| 010 | [Invitaciones pendientes](010-invitaciones/spec.md) | ✅ Completada | Alta |
| 011 | [Catalogador rápido](011-catalogador-rapido/spec.md) | ✅ Completada (fase 1) | Alta |
| 012 | [Recursos digitales en lote y Préstamos destacado](012-lote-digitales-y-prestamos/spec.md) | ✅ Completada | Media |
| 013 | [Portal de la Red de Bibliotecas Escolares](013-portal-red/spec.md) | ✅ Completada | Alta |
