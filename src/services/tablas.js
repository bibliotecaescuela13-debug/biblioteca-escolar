import { supabase } from '../lib/supabase';

// Consulta de lectura de cada tabla del panel (spec 004). Un único lugar para el orden de cada listado.
const CONSULTAS = {
  usuarios: () => supabase.from('usuarios').select('*').order('nombre'),
  prestamos: () => supabase.from('prestamos').select('*').order('created_at', { ascending: false }),
  servicios_impresion: () => supabase.from('servicios_impresion').select('*').order('created_at', { ascending: false }),
  servicios_video: () => supabase.from('servicios_video').select('*').order('created_at', { ascending: false }),
  actividades_lectura: () => supabase.from('actividades_lectura').select('*').order('fecha', { ascending: false }),
  libros: () => supabase.from('libros').select('*').order('titulo'),
};

export const TABLAS_ADMIN = Object.keys(CONSULTAS);

// Qué tablas cambian al escribir en un módulo. Además de la propia:
// - préstamos: los triggers ajustan el stock de libros;
// - usuarios: ON DELETE CASCADE borra sus servicios de impresión y video.
export const TABLAS_AFECTADAS = {
  libros: ['libros'],
  usuarios: ['usuarios', 'servicios_impresion', 'servicios_video'],
  prestamos: ['prestamos', 'libros'],
  servicios_impresion: ['servicios_impresion'],
  servicios_video: ['servicios_video'],
  actividades_lectura: ['actividades_lectura'],
};

// Devuelve { [tabla]: filas }. Lanza el primer error de Supabase.
export async function cargarTablas(tablas) {
  const resultados = await Promise.all(tablas.map((t) => CONSULTAS[t]()));
  const datos = {};
  resultados.forEach((res, i) => {
    if (res.error) throw res.error;
    datos[tablas[i]] = res.data || [];
  });
  return datos;
}
