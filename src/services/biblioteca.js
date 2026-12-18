import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Identidad de la biblioteca (spec 006 R20–R22). En la entrega 3a la app atiende a una sola
// biblioteca, elegida por VITE_BIBLIOTECA_SLUG; en la 3b sale de la URL (/b/:slug).
export const SLUG_POR_DEFECTO = import.meta.env?.VITE_BIBLIOTECA_SLUG || 'mariano-moreno';

export const TEMAS = ['calido', 'bosque', 'oceano', 'uva'];

// Se muestra mientras carga y si Supabase no responde, para que la app nunca quede sin nombre.
export const BIBLIOTECA_RESPALDO = {
  slug: 'mariano-moreno',
  nombre: 'Biblioteca Mariano Moreno',
  escuela: 'Escuela N° 13 "Blanco Encalada"',
  direccion: 'Eva Perón 651',
  localidad: 'General Ramírez, Entre Ríos',
  logo_url: null,
  tema: 'calido',
};

// Normaliza lo que viene de la base: campos vacíos → respaldo, tema desconocido → 'calido'.
export function normalizarBiblioteca(fila) {
  if (!fila) return BIBLIOTECA_RESPALDO;
  return {
    ...BIBLIOTECA_RESPALDO,
    ...Object.fromEntries(Object.entries(fila).filter(([, v]) => v !== null && v !== '')),
    logo_url: fila.logo_url || null,
    tema: TEMAS.includes(fila.tema) ? fila.tema : 'calido',
  };
}

// "Eva Perón 651, General Ramírez, Entre Ríos" (omite partes vacías).
export const ubicacionCompleta = (b) => [b.direccion, b.localidad].filter(Boolean).join(', ');

export async function cargarBiblioteca(slug = SLUG_POR_DEFECTO) {
  if (!isSupabaseConfigured) return BIBLIOTECA_RESPALDO;
  const { data, error } = await supabase
    .from('bibliotecas')
    .select('id, slug, nombre, escuela, direccion, localidad, logo_url, tema')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  return normalizarBiblioteca(data);
}
