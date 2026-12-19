import { supabase } from '../lib/supabase';

// Grupos por año lectivo (spec 007 R4, R8, R9). Un año cerrado es de solo lectura (lo impone la base).

export const TIPOS_GRUPO = [
  ['grado', 'Grado'],
  ['especial', 'Especial'],
  ['contingente_externo', 'Contingente externo'],
];

export async function cargarGrupos(bibliotecaId) {
  const consultas = [
    supabase.from('anios_lectivos').select('*').eq('biblioteca_id', bibliotecaId).order('anio', { ascending: false }),
    supabase.from('turnos').select('id, nombre').eq('biblioteca_id', bibliotecaId).order('orden'),
    supabase.from('usuarios').select('id, nombre').eq('biblioteca_id', bibliotecaId).eq('tipo', 'docente').order('nombre'),
    supabase.from('grupos').select('*').eq('biblioteca_id', bibliotecaId).order('nombre'),
  ];
  const [anios, turnos, docentes, grupos] = await Promise.all(consultas);
  for (const r of [anios, turnos, docentes, grupos]) if (r.error) throw r.error;
  return { anios: anios.data, turnos: turnos.data, docentes: docentes.data, grupos: grupos.data };
}

export async function guardarGrupo(id, fila, bibliotecaId) {
  const { error } = id
    ? await supabase.from('grupos').update(fila).eq('id', id)
    : await supabase.from('grupos').insert([{ ...fila, biblioteca_id: bibliotecaId }]);
  if (error) throw error;
}

export async function borrarGrupo(id) {
  const { error } = await supabase.from('grupos').delete().eq('id', id);
  if (error) throw error;
}

// Inserta varios grupos de una vez (copia del año anterior). Todo o nada.
export async function crearGrupos(filas, bibliotecaId) {
  const { error } = await supabase.from('grupos').insert(filas.map((f) => ({ ...f, biblioteca_id: bibliotecaId })));
  if (error) throw error;
}

// --- Reglas puras (con tests) ----------------------------------------------------------

// "4" + "B" → "4° B". Sin grado: la sección o vacío.
export function nombreGrupo(grado, seccion) {
  const g = String(grado ?? '').trim();
  const s = String(seccion ?? '').trim();
  if (!g) return s;
  return `${/^\d+$/.test(g) ? `${g}°` : g}${s ? ` ${s}` : ''}`;
}

// R4: un grado numérico avanza uno; lo demás queda igual (se corrige antes de confirmar).
export function avanzarGrado(grado) {
  const g = String(grado ?? '').trim();
  return /^\d+$/.test(g) ? String(Number(g) + 1) : g;
}

// Propuesta de copia: los grupos activos del año origen, con el grado avanzado y el nombre
// recalculado si seguía el patrón automático. El docente no se copia (cambia de año a año).
export function proponerCopia(gruposOrigen) {
  return gruposOrigen
    .filter((g) => g.activo)
    .map((g) => {
      const esGrado = g.tipo === 'grado';
      const grado = esGrado ? avanzarGrado(g.grado) : g.grado;
      const nombreAuto = g.nombre === nombreGrupo(g.grado, g.seccion);
      return {
        incluir: true,
        tipo: g.tipo,
        grado: grado || null,
        seccion: g.seccion || null,
        turno_id: g.turno_id || null,
        nombre: esGrado && nombreAuto ? nombreGrupo(grado, g.seccion) : g.nombre,
        integrantes: g.integrantes ?? null,
        docente_id: null,
      };
    });
}

// R9 antes de ir a la base: nombres vacíos o repetidos (contra el año destino y entre sí).
export function validarNombres(nuevos, existentes) {
  const usados = new Set(existentes.map((g) => g.nombre.trim().toLowerCase()));
  for (const g of nuevos) {
    const n = (g.nombre || '').trim().toLowerCase();
    if (!n) return 'Hay un grupo sin nombre.';
    if (usados.has(n)) return `El grupo "${g.nombre.trim()}" ya existe en ese año.`;
    usados.add(n);
  }
  return null;
}
