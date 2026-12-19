import { supabase } from '../lib/supabase';

// Estadísticas por año lectivo (spec 007, T10 — R22). Solo lectura; el RLS limita a la biblioteca.

export async function cargarAnios(bibliotecaId) {
  const { data, error } = await supabase.from('anios_lectivos').select('*')
    .eq('biblioteca_id', bibliotecaId).order('anio', { ascending: false });
  if (error) throw error;
  return data;
}

export async function cargarDatosAnio(bibliotecaId, anioId) {
  const q = (t, cols = '*') => supabase.from(t).select(cols).eq('biblioteca_id', bibliotecaId);
  const rs = await Promise.all([
    q('usos').eq('anio_lectivo_id', anioId),
    q('impresiones').eq('anio_lectivo_id', anioId),
    q('pagos').eq('anio_lectivo_id', anioId),
    q('grupos', 'id, nombre').eq('anio_lectivo_id', anioId),
    q('espacios', 'id, nombre'),
    q('servicios', 'id, nombre'),
    q('usuarios', 'id, nombre, tipo'),
    q('saldos_cuenta_corriente'),
  ]);
  for (const r of rs) if (r.error) throw r.error;
  const [usos, impresiones, pagos, grupos, espacios, servicios, usuarios, saldos] = rs.map((r) => r.data);
  return { usos, impresiones, pagos, grupos, espacios, servicios, usuarios, saldos };
}

// --- Reglas puras (con tests) ----------------------------------------------------------

const nombres = (lista) => Object.fromEntries(lista.map((x) => [x.id, x.nombre]));

// Usos por una clave (servicio_id, grupo_id, docente_id, espacio_id). Los cancelados no cuentan;
// se separan los realizados del resto (reservados a futuro, pendientes o ausentes).
export function usosPor(usos, clave, lista) {
  const n = nombres(lista);
  const m = new Map();
  for (const u of usos) {
    if (u.estado === 'cancelado') continue;
    const id = u[clave];
    const f = m.get(id) || { nombre: n[id] || '(sin dato)', realizados: 0, asistentes: 0, ausentes: 0, total: 0 };
    f.total += 1;
    if (u.estado === 'realizado') {
      f.realizados += 1;
      f.asistentes += Number(u.asistentes) || 0;
    }
    if (u.estado === 'ausente') f.ausentes += 1;
    m.set(id, f);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
}

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// Copias e importes por mes (sin anuladas). Mes = parte de la fecha ISO, sin zonas horarias.
export function impresionesPorMes(impresiones, pagos = []) {
  const filas = MESES.map((mes) => ({ mes, copias: 0, sin_cargo: 0, en_el_momento: 0, a_cuenta: 0, pagos: 0 }));
  for (const i of impresiones) {
    if (i.anulada) continue;
    const f = filas[Number(i.fecha.slice(5, 7)) - 1];
    f.copias += i.copias;
    if (i.sin_cargo) f.sin_cargo += i.copias;
    else if (i.a_cuenta) f.a_cuenta += Number(i.importe);
    else f.en_el_momento += Number(i.importe);
  }
  for (const p of pagos) if (!p.anulado) filas[Number(p.fecha.slice(5, 7)) - 1].pagos += Number(p.importe);
  return filas.filter((f) => f.copias || f.pagos);
}

export const deudas = (saldos) =>
  saldos.filter((s) => Number(s.saldo) > 0)
    .map((s) => ({ nombre: s.nombre, saldo: Number(s.saldo) }))
    .sort((a, b) => b.saldo - a.saldo);

// Detalle de usos para exportar (una fila por uso, con nombres legibles).
export function detalleUsos(usos, d) {
  const g = nombres(d.grupos), e = nombres(d.espacios), s = nombres(d.servicios), p = nombres(d.usuarios);
  return [...usos].sort((a, b) => (a.fecha + a.hora_inicio).localeCompare(b.fecha + b.hora_inicio)).map((u) => ({
    fecha: u.fecha, desde: u.hora_inicio?.slice(0, 5), hasta: u.hora_fin?.slice(0, 5),
    espacio: e[u.espacio_id] || '', servicio: s[u.servicio_id] || '', grupo: g[u.grupo_id] || '',
    docente: p[u.docente_id] || '', estado: u.estado, asistentes: u.asistentes ?? '', observaciones: u.observaciones || '',
  }));
}

export function detalleImpresiones(impresiones, usuarios) {
  const p = nombres(usuarios);
  return [...impresiones].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((i) => ({
    fecha: i.fecha, persona: p[i.usuario_id] || '', copias: i.copias, tipo: i.tipo_impresion,
    forma: i.sin_cargo ? 'sin cargo' : i.a_cuenta ? 'a cuenta' : 'en el momento',
    precio_unitario: i.precio_unitario, importe: i.importe, motivo_sin_cargo: i.motivo_sin_cargo || '',
    anulada: i.anulada ? 'sí' : 'no', motivo_anulacion: i.motivo_anulacion || '',
  }));
}

// --- Archivo 2026 (formato anterior, solo lectura; spec 007 T4, CA7) -------------------

export const ARCHIVO_2026 = [
  { tabla: 'archivo_2026_impresion', titulo: 'Impresiones', orden: 'created_at' },
  { tabla: 'archivo_2026_video', titulo: 'Sala de video', orden: 'created_at' },
  { tabla: 'archivo_2026_lectura', titulo: 'Actividades de lectura', orden: 'fecha' },
  { tabla: 'archivo_2026_asistencia', titulo: 'Asistencia a lectura', orden: 'created_at' },
];

export async function cargarArchivo2026(bibliotecaId) {
  const rs = await Promise.all(ARCHIVO_2026.map((a) =>
    supabase.from(a.tabla).select('*').eq('biblioteca_id', bibliotecaId).order(a.orden)));
  for (const r of rs) if (r.error) throw r.error;
  return Object.fromEntries(ARCHIVO_2026.map((a, i) => [a.tabla, rs[i].data]));
}

// Para exportar: sin ids internos (uuid de biblioteca, usuario o actividad).
export const filasExportables = (filas) =>
  filas.map((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'id' && !k.endsWith('_id'))));
