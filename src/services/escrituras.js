import { supabase } from '../lib/supabase';
import { conBiblioteca } from './tablas';

// Escrituras genéricas (spec 004 R3): toda alta lleva biblioteca_id (regla 3) y todo error se
// lanza para que lo maneje useCrud. Los permisos los decide el RLS, no estas funciones.
const resultado = ({ error }) => {
  if (error) throw error;
};

export const crear = async (tabla, filas, bibliotecaId) =>
  resultado(await supabase.from(tabla).insert(conBiblioteca(Array.isArray(filas) ? filas : [filas], bibliotecaId)));

export const actualizar = async (tabla, id, cambios) =>
  resultado(await supabase.from(tabla).update(cambios).eq('id', id));

export const borrar = async (tabla, id) => resultado(await supabase.from(tabla).delete().eq('id', id));

// Alta o edición según haya id.
export const guardar = (tabla, id, fila, bibliotecaId) => (id ? actualizar(tabla, id, fila) : crear(tabla, fila, bibliotecaId));
