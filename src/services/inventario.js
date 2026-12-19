import { supabase } from '../lib/supabase';
import { parseCSV } from '../lib/exportUtils';
import { ESTADOS_FISICOS, MOTIVOS_BAJA, PROCEDENCIAS, formatoInventario } from './catalogo';

// Fase C de la spec 008: lotes, ingreso en serie, recuento, libro de inventario e importación CSV.

const etiqueta = (lista, v) => (lista.find(([k]) => k === v) || [v, v ?? ''])[1];
const datos = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// --- Funciones puras -----------------------------------------------------------------------------

// Libro de inventario (R20) → filas para CSV. Las columnas inventario, inventario_anterior y
// estado_fisico son las mismas que acepta la importación: se exporta, se completa en Excel y se reimporta.
export const filasLibroInventario = (ejemplares) =>
  ejemplares.map((e) => ({
    inventario: formatoInventario(e.inventario),
    inventario_anterior: e.inventario_anterior || '',
    fecha_ingreso: e.fecha_ingreso,
    titulo: e.libros?.titulo || '',
    autor: e.libros?.autor || '',
    signatura: e.libros?.signatura || '',
    procedencia: etiqueta(PROCEDENCIAS, e.procedencia),
    detalle: e.procedencia_detalle || '',
    estado_fisico: e.estado_fisico,
    baja: e.baja_fecha ? `${etiqueta(MOTIVOS_BAJA, e.baja_motivo)} (${e.baja_fecha})` : '',
  }));

// Importación (R17): actualiza inventario_anterior y estado_fisico de ejemplares existentes por su
// número. Todo o nada: con un error no se aplica ninguna fila. Las celdas se toman como texto (no fórmulas).
export function parseInventarioCSV(texto, inventariosExistentes) {
  const registros = parseCSV(texto);
  const existentes = new Set(inventariosExistentes);
  const estados = ESTADOS_FISICOS.map(([v]) => v);
  const filas = [];
  const errores = [];
  const vistos = new Set();
  if (registros.length && !('inventario' in registros[0])) return { filas: [], errores: ['Falta la columna "inventario"'] };
  registros.forEach((r, i) => {
    const linea = i + 2;
    if (!Object.values(r).some(Boolean)) return; // fila vacía
    const inventario = /^\d{1,9}$/.test(r.inventario || '') ? parseInt(r.inventario, 10) : null;
    if (!inventario) return errores.push(`fila ${linea}: inventario inválido "${r.inventario ?? ''}"`);
    if (!existentes.has(inventario)) return errores.push(`fila ${linea}: el inventario ${formatoInventario(inventario)} no existe en esta biblioteca`);
    if (vistos.has(inventario)) return errores.push(`fila ${linea}: inventario ${formatoInventario(inventario)} repetido`);
    vistos.add(inventario);
    const cambios = {};
    if ('inventario_anterior' in r) cambios.inventario_anterior = (r.inventario_anterior || '').replace(/^'/, '').trim() || null;
    if (r.estado_fisico) {
      const estado = r.estado_fisico.toLowerCase();
      if (!estados.includes(estado)) return errores.push(`fila ${linea}: estado "${r.estado_fisico}" inválido (use ${estados.join(', ')})`);
      cambios.estado_fisico = estado;
    }
    if (Object.keys(cambios).length) filas.push({ inventario, cambios });
  });
  return errores.length ? { filas: [], errores } : { filas, errores };
}

// Ingreso en serie (R15): ¿el ISBN escaneado ya es un libro de esta biblioteca?
export const normalizarIsbn = (v) => (v || '').replace(/[^0-9Xx]/g, '').toUpperCase();
export const libroPorIsbn = (libros, isbn) => {
  const n = normalizarIsbn(isbn);
  return n ? libros.find((l) => normalizarIsbn(l.isbn) === n) || null : null;
};

// --- Datos ---------------------------------------------------------------------------------------

export const listarLotes = async (bibliotecaId) =>
  datos(await supabase.from('lotes').select('id, donante, fecha, observaciones').eq('biblioteca_id', bibliotecaId).order('fecha', { ascending: false })) || [];

export const crearLote = async (bibliotecaId, { donante, fecha, observaciones }) =>
  datos(await supabase.from('lotes').insert({ biblioteca_id: bibliotecaId, donante: donante.trim(), fecha, observaciones: observaciones || null }).select('id').single()).id;

export const libroDeInventario = async (bibliotecaId) =>
  datos(await supabase.from('ejemplares')
    .select('id, inventario, inventario_anterior, fecha_ingreso, procedencia, procedencia_detalle, estado_fisico, baja_motivo, baja_fecha, libros(titulo, autor, signatura)')
    .eq('biblioteca_id', bibliotecaId).order('inventario')) || [];

// Aplica la importación fila por fila (cada fila es un update chico; el RLS decide).
export async function aplicarImportacion(bibliotecaId, filas, ejemplares) {
  const idPor = new Map(ejemplares.map((e) => [e.inventario, e.id]));
  for (const f of filas) {
    datos(await supabase.from('ejemplares').update(f.cambios).eq('id', idPor.get(f.inventario)).eq('biblioteca_id', bibliotecaId));
  }
}

export const recuentoAbierto = async (bibliotecaId) =>
  datos(await supabase.from('recuentos').select('id, nota, iniciado_en').eq('biblioteca_id', bibliotecaId).is('cerrado_en', null).maybeSingle());

export const iniciarRecuento = async (bibliotecaId, nota) =>
  datos(await supabase.from('recuentos').insert({ biblioteca_id: bibliotecaId, nota: nota || null }).select('id, nota, iniciado_en').single());

export const cerrarRecuento = async (id) => datos(await supabase.from('recuentos').update({ cerrado_en: new Date().toISOString() }).eq('id', id));

export const escaneadosRecuento = async (recuentoId) =>
  (datos(await supabase.from('recuento_items').select('ejemplar_id').eq('recuento_id', recuentoId)) || []).map((i) => i.ejemplar_id);

// Registrar el mismo ejemplar dos veces no es error (se ignora el repetido).
export const registrarEnRecuento = async (recuentoId, ejemplarId, bibliotecaId) =>
  datos(await supabase.from('recuento_items').upsert({ recuento_id: recuentoId, ejemplar_id: ejemplarId, biblioteca_id: bibliotecaId }, { ignoreDuplicates: true }));

export const faltantesRecuento = async (recuentoId) => datos(await supabase.rpc('faltantes_recuento', { p_recuento: recuentoId })) || [];
