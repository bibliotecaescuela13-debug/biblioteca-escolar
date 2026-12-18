-- Spec 006 — Multi-biblioteca. FASE 3 (entrega 3b): recursos del OPAC por biblioteca.
--
-- Aplicar ANTES de publicar el frontend de la entrega 3b (si no, el OPAC queda sin la
-- sección "Recursos y herramientas", sin otros efectos).
-- Idempotente.
--
-- Cada recurso: {"icono": "📘", "titulo": "...", "descripcion": "...", "url": "https://..."}.
-- El frontend descarta los que no tengan título o cuya URL no sea http(s).

begin;

alter table public.bibliotecas
  add column if not exists recursos jsonb not null default '[]'::jsonb;

alter table public.bibliotecas drop constraint if exists bibliotecas_recursos_es_arreglo;
alter table public.bibliotecas
  add constraint bibliotecas_recursos_es_arreglo check (jsonb_typeof(recursos) = 'array');

-- Los recursos que la app mostraba fijos pasan a ser de Mariano Moreno (solo si no tiene ya).
update public.bibliotecas
set recursos = '[
  {"icono": "📘", "titulo": "Seguinos en Facebook",
   "descripcion": "Novedades, eventos y noticias de la Escuela N° 13 \"Blanco Encalada\".",
   "url": "https://www.facebook.com/61574999103555"},
  {"icono": "📝", "titulo": "App Notitas",
   "descripcion": "Herramienta para crear y previsualizar notitas para imprimir. Ideal para comunicados rápidos.",
   "url": "https://wox9000.github.io/app-Notitas/"},
  {"icono": "🔤", "titulo": "Convertir Apellidos",
   "descripcion": "Utilidad para formatear y ordenar listas de nombres y apellidos por género. Muy útil para docentes.",
   "url": "https://wox9000.github.io/appConvertirApellidos/"}
]'::jsonb
where slug = 'mariano-moreno' and recursos = '[]'::jsonb;

commit;

-- Verificación: debe devolver 3.
--   select jsonb_array_length(recursos) from bibliotecas where slug = 'mariano-moreno';
