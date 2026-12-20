import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { normalizar } from './catalogarRapido';

// Portal de la Red de Bibliotecas Escolares (spec 013). Solo lee datos públicos:
// bibliotecas activas, libros y la fila de textos `red`.

export const RED_RESPALDO = { nombre: 'Red de Bibliotecas Escolares', presentacion: '', contacto: '' };
const CLAVE_MIA = 'red-mi-biblioteca';

// --- Funciones puras ---------------------------------------------------------------------------

// Bibliotecas agrupadas por localidad (y departamento si hay más de uno), en orden alfabético.
export function agruparPorLocalidad(bibliotecas) {
  const varios = new Set(bibliotecas.map((b) => b.departamento).filter(Boolean)).size > 1;
  const grupos = new Map();
  for (const b of bibliotecas) {
    const loc = b.localidad?.trim() || 'Sin localidad';
    const titulo = varios && b.departamento ? `${loc} (Dpto. ${b.departamento})` : loc;
    grupos.set(titulo, [...(grupos.get(titulo) || []), b]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === 'Sin localidad') - (b === 'Sin localidad') || a.localeCompare(b, 'es'))
    .map(([localidad, lista]) => ({ localidad, bibliotecas: lista.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es')) }));
}

export const localidades = (bibliotecas) =>
  [...new Set(bibliotecas.map((b) => b.localidad?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

// Filtra por nombre, escuela, localidad o departamento (sin tildes ni mayúsculas).
export function filtrarBibliotecas(bibliotecas, texto, localidad = '') {
  const q = normalizar(texto);
  return bibliotecas.filter((b) =>
    (!localidad || b.localidad?.trim() === localidad)
    && (!q || normalizar([b.nombre, b.escuela, b.localidad, b.departamento, b.direccion].join(' ')).includes(q)));
}

// Libros de la red → una fila por obra con las bibliotecas que la tienen (R3).
export function agruparPorObra(libros) {
  const porObra = new Map();
  for (const l of libros) {
    if (!l.bibliotecas) continue; // biblioteca inactiva: el RLS no la devuelve
    const clave = l.obra_id || `${normalizar(l.titulo)}|${normalizar(l.autor)}`;
    const fila = porObra.get(clave) || { clave, titulo: l.titulo, autor: l.autor, portada_url: l.portada_url, en: [] };
    if (!fila.portada_url && l.portada_url) fila.portada_url = l.portada_url;
    fila.en.push({
      slug: l.bibliotecas.slug, nombre: l.bibliotecas.nombre, localidad: l.bibliotecas.localidad,
      disponibles: l.cantidad_disponible ?? 0, total: l.cantidad_total ?? 0,
    });
    porObra.set(clave, fila);
  }
  return [...porObra.values()].map((f) => ({
    ...f,
    en: f.en.sort((a, b) => b.disponibles - a.disponibles || a.nombre.localeCompare(b.nombre, 'es')),
    disponibles: f.en.reduce((s, x) => s + x.disponibles, 0),
  }));
}

// --- Navegador ---------------------------------------------------------------------------------

export const recordarMiBiblioteca = (slug) => { try { localStorage.setItem(CLAVE_MIA, slug); } catch { /* sin almacenamiento */ } };
export const miBiblioteca = () => { try { return localStorage.getItem(CLAVE_MIA); } catch { return null; } };

// --- Datos -------------------------------------------------------------------------------------

const datos = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export async function cargarRed() {
  if (!isSupabaseConfigured) return RED_RESPALDO;
  // Si la migración 013 todavía no está aplicada, el portal sigue con los textos por defecto.
  const { data, error } = await supabase.from('red').select('nombre, presentacion, contacto').maybeSingle();
  return error || !data ? RED_RESPALDO : data;
}

export const guardarRed = async (cambios) =>
  datos(await supabase.from('red').update({ ...cambios, actualizado_en: new Date().toISOString() }).eq('id', true));

export async function contarLibrosDeLaRed() {
  if (!isSupabaseConfigured) return null;
  const { count, error } = await supabase.from('libros').select('id', { count: 'exact', head: true });
  return error ? null : count;
}

const limpiar = (t) => t.replace(/[,()*\\%_]/g, ' ').trim();

export async function buscarEnLaRed(termino) {
  const t = limpiar(termino || '');
  if (t.length < 2) return [];
  const libros = datos(await supabase
    .from('libros')
    .select('id, titulo, autor, obra_id, portada_url, cantidad_disponible, cantidad_total, bibliotecas(slug, nombre, localidad)')
    .or(`titulo.ilike.*${t}*,autor.ilike.*${t}*`)
    .order('titulo')
    .limit(60)) || [];
  return agruparPorObra(libros).slice(0, 30);
}
