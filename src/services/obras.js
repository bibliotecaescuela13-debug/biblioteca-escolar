import { supabase } from '../lib/supabase';

// Catálogo compartido entre bibliotecas (spec 006 R16–R18). Las obras son de lectura pública;
// crear lo autoriza "Admins crean obras" y editar `puede_editar_obra()` en la base.


// Mismo criterio que public.normalizar_isbn(): solo dígitos y X, en mayúsculas.
export const normalizarIsbn = (valor) => (valor || '').replace(/[^0-9Xx]/g, '').toUpperCase() || null;

// ¿El texto buscado es un ISBN? (10 o 13 caracteres una vez normalizado y sin letras sueltas)
export function esIsbn(termino) {
  if (/[a-wyz]/i.test(termino || '')) return false;
  const n = normalizarIsbn(termino);
  return Boolean(n) && (n.length === 10 || n.length === 13);
}

// Comodines de ILIKE escapados: buscar "50%" no debe traer todo.
const escaparLike = (t) => t.replace(/[\\%_]/g, (c) => `\\${c}`);
// En un filtro or() de PostgREST la coma y los paréntesis separan condiciones (se quitan) y * es el comodín.
const sinSeparadores = (t) => escaparLike(t.replace(/[,()*]/g, ' ').trim());

export async function buscarObras(termino) {
  const t = (termino || '').trim();
  if (!t) return [];
  let consulta = supabase.from('obras').select('id, titulo, autor, isbn, categoria, portada_url, cdu_clase, cdu, niveles, areas, materias, genero, tipo_material');
  consulta = esIsbn(t)
    ? consulta.eq('isbn', normalizarIsbn(t))
    : consulta.or(`titulo.ilike.*${sinSeparadores(t)}*,autor.ilike.*${sinSeparadores(t)}*`).order('titulo').limit(8);
  const { data, error } = await consulta;
  if (error) throw error;
  return data || [];
}

// R18: si otra biblioteca tiene esta obra, solo el super admin puede editar su ficha.
export async function puedeEditarObra(obraId) {
  if (!obraId) return true;
  const { data, error } = await supabase.rpc('puede_editar_obra', { o: obraId });
  if (error) throw error;
  return Boolean(data);
}

// Lleva la ficha y la clasificación (filaObra del formulario) a la obra; solo si puedeEditarObra dio true.
export async function actualizarObra(obraId, datos) {
  const fila = { ...datos, isbn: normalizarIsbn(datos.isbn) };
  const { error } = await supabase.from('obras').update(fila).eq('id', obraId);
  if (error) throw error;
}
