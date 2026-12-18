import { supabase } from '../lib/supabase';

// Consulta de lectura de cada tabla del panel (spec 004). Un único lugar para el orden de cada listado.
// Siempre filtradas por biblioteca: el RLS ya lo garantiza, el filtro evita traer filas de otras
// bibliotecas que la persona también administre (spec 006 §3.5).
const ORDEN = {
  usuarios: ['nombre', true],
  prestamos: ['created_at', false],
  servicios_impresion: ['created_at', false],
  servicios_video: ['created_at', false],
  actividades_lectura: ['fecha', false],
  libros: ['titulo', true],
};

const CONSULTAS = Object.fromEntries(
  Object.entries(ORDEN).map(([tabla, [columna, ascending]]) => [
    tabla,
    (bibliotecaId) =>
      supabase.from(tabla).select('*').eq('biblioteca_id', bibliotecaId).order(columna, { ascending }),
  ]),
);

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
export async function cargarTablas(tablas, bibliotecaId) {
  if (!bibliotecaId) throw new Error('Falta la biblioteca');
  const resultados = await Promise.all(tablas.map((t) => CONSULTAS[t](bibliotecaId)));
  const datos = {};
  resultados.forEach((res, i) => {
    if (res.error) throw res.error;
    datos[tablas[i]] = res.data || [];
  });
  return datos;
}

// Catálogo público (OPAC) de una biblioteca.
export async function cargarCatalogo(bibliotecaId) {
  return (await cargarTablas(['libros'], bibliotecaId)).libros;
}

// Agrega la biblioteca a filas nuevas (spec 006 R7: toda alta indica su biblioteca).
export const conBiblioteca = (filas, bibliotecaId) => filas.map((f) => ({ ...f, biblioteca_id: bibliotecaId }));
