import { supabase } from '../lib/supabase';
import { aMinutos } from '../lib/fechas';

// Agenda de usos por espacio (spec 007 R10–R15, R21). La base impide superposiciones (EXCLUDE)
// y valida docente, año y fechas; acá se avisa antes para dar mensajes claros.

export const ESTADOS = {
  reservado: { etiqueta: 'Reservado', clase: 'bg-primario-100 text-primario-900 border-primario-300' },
  pendiente: { etiqueta: 'Pendiente de confirmar', clase: 'bg-yellow-100 text-yellow-900 border-yellow-400' },
  realizado: { etiqueta: 'Realizado', clase: 'bg-green-100 text-green-900 border-green-400' },
  ausente: { etiqueta: 'Ausente', clase: 'bg-red-50 text-red-800 border-red-300' },
  cancelado: { etiqueta: 'Cancelado', clase: 'bg-gray-100 text-gray-500 border-gray-300 line-through' },
};

export async function cargarAgenda(bibliotecaId) {
  const q = (t) => supabase.from(t).select('*').eq('biblioteca_id', bibliotecaId);
  const [anios, espacios, servicios, turnos, franjas, docentes] = await Promise.all([
    q('anios_lectivos').eq('estado', 'abierto'),
    q('espacios').eq('activo', true).order('nombre'),
    q('servicios').eq('activo', true).order('nombre'),
    q('turnos').order('orden'),
    q('franjas_horarias').order('hora_inicio'),
    supabase.from('usuarios').select('id, nombre').eq('biblioteca_id', bibliotecaId).eq('tipo', 'docente').order('nombre'),
  ]);
  for (const r of [anios, espacios, servicios, turnos, franjas, docentes]) if (r.error) throw r.error;
  const anio = anios.data[0] || null;
  let grupos = [];
  if (anio) {
    const r = await q('grupos').eq('anio_lectivo_id', anio.id).eq('activo', true).order('nombre');
    if (r.error) throw r.error;
    grupos = r.data;
  }
  return { anio, espacios: espacios.data, servicios: servicios.data, turnos: turnos.data, franjas: franjas.data, docentes: docentes.data, grupos };
}

export async function cargarUsos(bibliotecaId, espacioId, desde, hasta) {
  const { data, error } = await supabase.from('usos').select('*')
    .eq('biblioteca_id', bibliotecaId).eq('espacio_id', espacioId)
    .gte('fecha', desde).lte('fecha', hasta).order('hora_inicio');
  if (error) throw error;
  return data;
}

export async function guardarUso(id, fila, bibliotecaId) {
  const { error } = id
    ? await supabase.from('usos').update(fila).eq('id', id)
    : await supabase.from('usos').insert([{ ...fila, biblioteca_id: bibliotecaId }]);
  if (error) throw error;
}

// --- Reglas puras (con tests) ----------------------------------------------------------

// [inicio, fin): 8:00–8:40 y 8:40–9:20 no se superponen.
export const seSuperponen = (a, b) =>
  aMinutos(a.hora_inicio) < aMinutos(b.hora_fin) && aMinutos(b.hora_inicio) < aMinutos(a.hora_fin);

// R13 antes de ir a la base: choque con otro uso activo del mismo día (no consigo mismo).
export function choqueCon(uso, usosDelDia) {
  return usosDelDia.find((u) => u.id !== uso.id && u.estado !== 'cancelado' && seSuperponen(uso, u)) || null;
}

// R15: una reserva de un día pasado que sigue "reservado" se muestra como pendiente de confirmar.
export const estadoVisible = (uso, hoy) => (uso.estado === 'reservado' && uso.fecha < hoy ? 'pendiente' : uso.estado);

// Franjas libres de un día (atajos para reservar con un clic).
export const franjasLibres = (franjas, usosDelDia) =>
  franjas.filter((f) => !choqueCon({ id: null, hora_inicio: f.hora_inicio, hora_fin: f.hora_fin }, usosDelDia));

// Validación del formulario (R10, R11, R14). Devuelve un mensaje o null.
export function validarUso(u, anio) {
  if (!u.grupo_id) return 'Elegí el grupo.';
  if (!u.servicio_id) return 'Elegí el servicio.';
  if (!u.docente_id) return 'Elegí el docente responsable.';
  if (!u.hora_inicio || !u.hora_fin) return 'Indicá la hora de inicio y de fin.';
  if (aMinutos(u.hora_fin) <= aMinutos(u.hora_inicio)) return 'La hora de fin debe ser posterior a la de inicio.';
  if (anio && (u.fecha < anio.fecha_inicio || u.fecha > anio.fecha_fin)) {
    return `La fecha está fuera del año lectivo ${anio.anio} (${anio.fecha_inicio} a ${anio.fecha_fin}).`;
  }
  if (u.asistentes !== '' && u.asistentes != null && !(Number.isInteger(Number(u.asistentes)) && Number(u.asistentes) >= 0)) {
    return 'Asistentes debe ser un número entero.';
  }
  return null;
}
