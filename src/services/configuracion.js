import { supabase } from '../lib/supabase';

// Configuración de servicios por biblioteca (spec 007 R1, R6, R7, R17, R20b).
// Las reglas fuertes (un año abierto, franjas sin superposición, año cerrado) las impone la base;
// acá se validan antes solo para dar mensajes claros.

const ORDEN = {
  anios_lectivos: ['anio', false],
  turnos: ['orden', true],
  franjas_horarias: ['hora_inicio', true],
  espacios: ['nombre', true],
  servicios: ['nombre', true],
  tarifas: ['vigente_desde', false],
};

export async function cargarConfiguracion(bibliotecaId) {
  const tablas = Object.keys(ORDEN);
  const [respuestas, tope] = await Promise.all([
    Promise.all(tablas.map((t) => supabase.from(t).select('*').eq('biblioteca_id', bibliotecaId).order(ORDEN[t][0], { ascending: ORDEN[t][1] }))),
    supabase.from('bibliotecas').select('tope_deuda_docente').eq('id', bibliotecaId).maybeSingle(),
  ]);
  const datos = {};
  respuestas.forEach(({ data, error }, i) => {
    if (error) throw error;
    datos[tablas[i]] = data || [];
  });
  if (tope.error) throw tope.error;
  datos.tope = tope.data?.tope_deuda_docente ?? null;
  return datos;
}

export async function guardarFila(tabla, id, fila, bibliotecaId) {
  const { error } = id
    ? await supabase.from(tabla).update(fila).eq('id', id)
    : await supabase.from(tabla).insert([{ ...fila, biblioteca_id: bibliotecaId }]);
  if (error) throw error;
}

export async function borrarFila(tabla, id) {
  const { error } = await supabase.from(tabla).delete().eq('id', id);
  if (error) throw error;
}

// null = sin límite; 0 = sin cuenta corriente (R20b).
export async function fijarTope(bibliotecaId, tope) {
  const { error } = await supabase.rpc('fijar_tope_deuda', { p_biblioteca: bibliotecaId, p_tope: tope });
  if (error) throw error;
}

// Deuda pendiente total, para advertir antes de cerrar un año (R5).
export async function deudaPendiente(bibliotecaId) {
  const { data, error } = await supabase.from('saldos_cuenta_corriente').select('saldo').eq('biblioteca_id', bibliotecaId).gt('saldo', 0);
  if (error) throw error;
  return { personas: data.length, total: data.reduce((s, r) => s + Number(r.saldo), 0) };
}

// Errores de Postgres → mensajes para la persona.
export function mensajeDeError(error) {
  switch (error?.code) {
    case '23P01': return 'Se superpone con otro horario.';
    case '23503': return 'Está en uso: desactivalo en lugar de borrarlo.';
    case '23505': return 'Ya existe uno con ese nombre o dato.';
    default: return error?.message || 'Error desconocido.';
  }
}

// --- Validaciones puras (con tests) ---------------------------------------------------

const aMinutos = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};

// Franja: fin > inicio y sin pisar otras franjas del mismo turno ([inicio, fin)).
export function validarFranja(franja, existentes) {
  if (!franja.nombre?.trim()) return 'Poné un nombre (ej. "1ª hora").';
  if (!franja.hora_inicio || !franja.hora_fin) return 'Indicá la hora de inicio y de fin.';
  const ini = aMinutos(franja.hora_inicio);
  const fin = aMinutos(franja.hora_fin);
  if (fin <= ini) return 'La hora de fin debe ser posterior a la de inicio.';
  const choque = existentes.find(
    (f) => f.id !== franja.id && f.turno_id === franja.turno_id && ini < aMinutos(f.hora_fin) && aMinutos(f.hora_inicio) < fin,
  );
  return choque ? `Se superpone con "${choque.nombre}".` : null;
}

export function validarAnio(a) {
  if (!Number.isInteger(Number(a.anio)) || a.anio < 2000 || a.anio > 2100) return 'Año inválido.';
  if (!a.fecha_inicio || !a.fecha_fin) return 'Indicá las fechas de inicio y fin.';
  if (a.fecha_fin <= a.fecha_inicio) return 'La fecha de fin debe ser posterior a la de inicio.';
  return null;
}

// Tarifa vigente a una fecha para cada combinación (la más reciente con vigente_desde <= fecha).
export function tarifaVigente(tarifas, tipoImpresion, tipoUsuario, fecha) {
  return tarifas
    .filter((t) => t.tipo_impresion === tipoImpresion && t.tipo_usuario === tipoUsuario && t.vigente_desde <= fecha)
    .sort((a, b) => (a.vigente_desde < b.vigente_desde ? 1 : -1))[0] || null;
}

// Propuesta para el año siguiente: mismas fechas corridas un año.
export function proponerAnioSiguiente(anios) {
  const ultimo = anios.reduce((max, a) => (!max || a.anio > max.anio ? a : max), null);
  if (!ultimo) {
    const y = new Date().getFullYear();
    return { anio: y, fecha_inicio: `${y}-03-01`, fecha_fin: `${y}-12-15` };
  }
  const corre = (f) => `${Number(f.slice(0, 4)) + 1}${f.slice(4)}`;
  return { anio: ultimo.anio + 1, fecha_inicio: corre(ultimo.fecha_inicio), fecha_fin: corre(ultimo.fecha_fin) };
}
