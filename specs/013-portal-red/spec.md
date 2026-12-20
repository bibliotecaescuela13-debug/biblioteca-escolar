# Spec 013 — Portal de la Red de Bibliotecas Escolares

- **Estado:** ✅ Completada (aprobada el 2026-12-20)
- **Prioridad:** Alta
- **Depende de:** 006 (multi-biblioteca, catálogo compartido)

## 1. Problema

El proyecto nació como la biblioteca de la Escuela 13 y hoy es una red, con General Ramírez como punto de partida y Nogoyá o Paraná como próximos pasos posibles. La portada (`/`) es una lista simple y, si hay una sola biblioteca, entra directo a ella. Falta una puerta de entrada con identidad de red que lleve a cada biblioteca y permita buscar en toda la red.

Dominio de la red: `red-bibliotecas-escolares.vercel.app`, agregado en Vercel sin costo. El dominio viejo sigue funcionando.

## 2. Requisitos

- **R1. Elegí tu biblioteca (principal).** Tarjetas con logo, nombre, escuela, dirección y localidad, más un buscador por nombre de escuela o localidad. Las tarjetas se agrupan por localidad (General Ramírez, Nogoyá…), con un filtro cuando haya más de una.
- **R2. Recordar la propia.** La última biblioteca visitada queda guardada en el navegador y aparece arriba como "Ir a mi biblioteca". La portada **ya no** redirige sola, ni con una sola biblioteca.
- **R3. Buscar en toda la red (secundario).** Una caja chica: "¿Buscás un libro en toda la red?". El resultado es una obra por fila, con las bibliotecas que la tienen y cuántos ejemplares están disponibles en cada una, y un enlace a la ficha en el OPAC de esa biblioteca. Solo usa datos ya públicos (`libros`, `obras`). Se puede filtrar por localidad.
- **R4. Identidad de la red.** Título "Red de Bibliotecas Escolares", una frase de presentación, la cantidad de bibliotecas y de libros de la red, y un pie con contacto. Los textos son configurables, no fijos en el código. Decidido: tabla `red` de una sola fila, editable desde el panel de super admin.
- **R5. Escala regional.** Ya existe `bibliotecas.localidad`. Se agrega `departamento` (opcional), que solo se muestra cuando hay bibliotecas de más de un departamento.
- **R6. Rendimiento y límites gratuitos.** La búsqueda de la red pide como máximo 30 obras por consulta. La portada carga una sola consulta con las bibliotecas activas.

## 3. Diseño (borrador)

- `src/pages/PaginaInicio.jsx` se convierte en el portal.
- `src/services/red.js`: `buscarEnLaRed(termino, localidad)` (libros con su biblioteca y su disponibilidad, agrupados por obra) y la agrupación por localidad, todas funciones puras con tests.
- Migración chica e idempotente: `bibliotecas.departamento` (opcional), más lo que se decida en R4.
- El panel de super admin permite editar `localidad` y `departamento`.

## 4. Fuera de alcance

- Préstamo interbibliotecario (pedir un libro a otra escuela).
- Mapa interactivo (requiere servicios de mapas; quizá más adelante con OpenStreetMap).
- Dominio propio pago (.com.ar).

## 5. Tareas

- [x] T1 Servicio `red.js` y sus tests.
- [x] T2 Portal: elegí tu biblioteca, recordar la propia, agrupación por localidad.
- [x] T3 Búsqueda en toda la red.
- [x] T4 Migración de `departamento` y la identidad de la red; edición en el panel de super admin.
- [x] T5 Documentar cómo agregar un dominio (ver abajo).

## 6. Cómo sumar un dominio `.vercel.app` (gratis)

1. En Vercel, ir al proyecto › Settings › Domains › Add Existing y escribir el nombre nuevo, conectándolo a **Production**.
2. En Supabase, ir a Authentication › URL Configuration:
   - poner el dominio nuevo como **Site URL**;
   - agregar `https://<dominio>/**` en **Redirect URLs**, sin quitar los anteriores.
3. Cuando el nuevo funcione, el viejo puede redirigir con **308** al nuevo. Los enlaces viejos siguen andando.
