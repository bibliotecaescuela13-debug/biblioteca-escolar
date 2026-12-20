import { supabase } from '../lib/supabase';
import { SLUG } from '../lib/rutas';
import { TEMAS } from './biblioteca';

// Panel del super admin (spec 006 R2, R9, R14). Todo lo autoriza el RLS / las funciones SQL:
// si alguien que no es super admin llama a esto, recibe listas vacías o un error.

const sinError = ({ data, error }) => {
  if (error) throw error;
  return data || [];
};

export const listarEstadisticas = async () => sinError(await supabase.rpc('estadisticas_bibliotecas'));
export const listarMiembros = async () => sinError(await supabase.rpc('miembros_de_bibliotecas'));
// El super admin ve también las inactivas (política "Superadmin gestiona bibliotecas").
export const listarTodasLasBibliotecas = async () =>
  sinError(await supabase.from('bibliotecas').select('*').order('nombre'));

const CAMPOS = ['slug', 'nombre', 'escuela', 'direccion', 'localidad', 'departamento', 'logo_url', 'tema', 'activa'];

// Valida y limpia el formulario; devuelve { fila } o { error } con un mensaje para la persona.
export function prepararBiblioteca(form) {
  const fila = {};
  CAMPOS.forEach((c) => {
    const v = typeof form[c] === 'string' ? form[c].trim() : form[c];
    fila[c] = v === '' ? null : v;
  });
  fila.slug = (fila.slug || '').toLowerCase();
  fila.activa = Boolean(fila.activa);
  if (!fila.nombre) return { error: 'El nombre es obligatorio.' };
  if (!SLUG.test(fila.slug)) return { error: 'La dirección (slug) debe tener 3 a 40 letras minúsculas, números o guiones.' };
  if (!TEMAS.includes(fila.tema)) return { error: 'Elegí un tema de la lista.' };
  if (fila.logo_url && !/^https?:\/\//i.test(fila.logo_url)) return { error: 'El logo debe ser una URL http(s).' };
  return { fila };
}

export async function guardarBiblioteca(id, fila) {
  const consulta = id
    ? supabase.from('bibliotecas').update(fila).eq('id', id)
    : supabase.from('bibliotecas').insert([fila]);
  const { error } = await consulta;
  if (error) throw error;
}

// Devuelve true si quedó asignado y false si quedó como invitación pendiente (spec 010).
export async function asignarMiembro(email, bibliotecaId, rol) {
  const { data, error } = await supabase.rpc('asignar_membresia', { p_email: email, p_biblioteca: bibliotecaId, p_rol: rol });
  if (error) throw error;
  return data !== null;
}

// Invitaciones pendientes (spec 010): el super admin ve todas; el admin, las de socio de su biblioteca.
export const listarInvitaciones = async () => sinError(await supabase.rpc('invitaciones_pendientes'));
export async function cancelarInvitacion(id) {
  const { error } = await supabase.rpc('cancelar_invitacion', { p_id: id });
  if (error) throw error;
}

export async function quitarMiembro(membresiaId) {
  const { error } = await supabase.from('membresias').delete().eq('id', membresiaId);
  if (error) throw error;
}
