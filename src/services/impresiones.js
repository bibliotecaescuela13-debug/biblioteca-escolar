import { supabase } from '../lib/supabase';
import { tarifaVigente } from './configuracion';

// Impresión con cobro (spec 007, T9 — R16 a R20b). El importe lo calcula la base (trigger
// calcular_impresion): acá solo se muestra una estimación. Impresiones y pagos no se editan
// ni se borran: se anulan con motivo.

export const TIPOS_IMPRESION = { blanco_negro: 'Blanco y negro', color: 'Color' };
export const MEDIOS = { efectivo: 'Efectivo', transferencia: 'Transferencia' };
export const FORMAS = {
  en_el_momento: 'Paga en el momento',
  a_cuenta: 'A cuenta (cuenta corriente)',
  sin_cargo: 'Sin cargo',
};

export async function cargarCobro(bibliotecaId) {
  const q = (t, cols = '*') => supabase.from(t).select(cols).eq('biblioteca_id', bibliotecaId);
  const [anios, usuarios, tarifas, saldos, bib] = await Promise.all([
    q('anios_lectivos').eq('estado', 'abierto'),
    q('usuarios', 'id, nombre, tipo').order('nombre'),
    q('tarifas'),
    q('saldos_cuenta_corriente'),
    supabase.from('bibliotecas').select('tope_deuda_docente').eq('id', bibliotecaId).maybeSingle(),
  ]);
  for (const r of [anios, usuarios, tarifas, saldos, bib]) if (r.error) throw r.error;
  return {
    anio: anios.data[0] || null,
    usuarios: usuarios.data,
    tarifas: tarifas.data,
    saldos: saldos.data,
    tope: bib.data?.tope_deuda_docente ?? null,
  };
}

export async function cargarMovimientos(bibliotecaId, anioId) {
  const q = (t) => supabase.from(t).select('*').eq('biblioteca_id', bibliotecaId).eq('anio_lectivo_id', anioId)
    .order('fecha', { ascending: false }).order('created_at', { ascending: false });
  const [imp, pag] = await Promise.all([q('impresiones'), q('pagos')]);
  if (imp.error) throw imp.error;
  if (pag.error) throw pag.error;
  return { impresiones: imp.data, pagos: pag.data };
}

// Nunca se envían tarifa_id, precio_unitario ni importe: los fija la base (R17).
export async function registrarImpresion(form, bibliotecaId, anioId) {
  const fila = filaImpresion(form);
  const { error } = await supabase.from('impresiones').insert([{ ...fila, biblioteca_id: bibliotecaId, anio_lectivo_id: anioId }]);
  if (error) throw error;
}

export async function anularImpresion(id, motivo) {
  const { error } = await supabase.from('impresiones').update({ anulada: true, motivo_anulacion: motivo.trim() }).eq('id', id);
  if (error) throw error;
}

export async function registrarPago(form, bibliotecaId, anioId) {
  const { error } = await supabase.from('pagos').insert([{
    biblioteca_id: bibliotecaId, anio_lectivo_id: anioId, usuario_id: form.usuario_id,
    fecha: form.fecha, importe: Number(form.importe), medio: form.medio,
  }]);
  if (error) throw error;
}

export async function anularPago(id, motivo) {
  const { error } = await supabase.from('pagos').update({ anulado: true, motivo_anulacion: motivo.trim() }).eq('id', id);
  if (error) throw error;
}

// --- Reglas puras (con tests) ----------------------------------------------------------

export const tipoTarifa = (usuario) => (usuario?.tipo === 'docente' ? 'docente' : 'comunidad');

export function filaImpresion(form) {
  const fila = {
    fecha: form.fecha,
    usuario_id: form.usuario_id,
    copias: Number(form.copias),
    tipo_impresion: form.tipo_impresion,
    a_cuenta: form.forma === 'a_cuenta',
    sin_cargo: form.forma === 'sin_cargo',
  };
  if (fila.sin_cargo) fila.motivo_sin_cargo = form.motivo_sin_cargo.trim();
  return fila;
}

// Estimación para mostrar antes de guardar (la base recalcula y manda).
export function estimarImporte(form, usuario, tarifas) {
  if (form.forma === 'sin_cargo') return { importe: 0, tarifa: null };
  const tarifa = tarifaVigente(tarifas, form.tipo_impresion, tipoTarifa(usuario), form.fecha);
  if (!tarifa) return { importe: null, tarifa: null };
  return { importe: Number(tarifa.precio) * (Number(form.copias) || 0), tarifa };
}

export const saldoDe = (saldos, usuarioId) => Number(saldos.find((s) => s.usuario_id === usuarioId)?.saldo || 0);

// Valida el alta. Devuelve un mensaje o null. Refleja R18–R20b del trigger para avisar antes.
export function validarImpresion(form, usuario, { tarifas, saldos, tope, anio }) {
  if (!usuario) return 'Elegí la persona.';
  const copias = Number(form.copias);
  if (!Number.isInteger(copias) || copias <= 0) return 'Las copias deben ser un número entero mayor que cero.';
  if (anio && (form.fecha < anio.fecha_inicio || form.fecha > anio.fecha_fin)) {
    return `La fecha está fuera del año lectivo ${anio.anio}.`;
  }
  if (form.forma === 'sin_cargo') {
    return form.motivo_sin_cargo?.trim() ? null : 'Indicá el motivo de la impresión sin cargo.';
  }
  if (form.forma === 'a_cuenta' && usuario.tipo !== 'docente') {
    return 'Solo los docentes tienen cuenta corriente: la comunidad paga en el momento.';
  }
  const { importe } = estimarImporte(form, usuario, tarifas);
  if (importe == null) {
    return `No hay tarifa vigente para ${TIPOS_IMPRESION[form.tipo_impresion].toLowerCase()} / ${tipoTarifa(usuario)}: cargala en Configuración.`;
  }
  if (form.forma === 'a_cuenta' && tope != null) {
    const saldo = saldoDe(saldos, usuario.id);
    if (saldo + importe > Number(tope)) {
      return `Supera el tope de deuda (${pesos(tope)}): saldo ${pesos(saldo)} + ${pesos(importe)}. Puede pagarla en el momento.`;
    }
  }
  return null;
}

export function validarPago(form, saldo) {
  if (!form.usuario_id) return 'Elegí la persona.';
  const importe = Number(form.importe);
  if (!(importe > 0)) return 'El importe debe ser mayor que cero.';
  if (importe > saldo) return `El pago (${pesos(importe)}) supera el saldo adeudado (${pesos(saldo)}).`;
  return null;
}

export const validarMotivo = (motivo) => (motivo?.trim() ? null : 'Indicá el motivo de la anulación.');

// Resumen del año: lo cobrado en el momento, lo cargado a cuenta y lo pagado (sin anuladas).
export function resumenAnio(impresiones, pagos) {
  const r = { copias: 0, enElMomento: 0, aCuenta: 0, sinCargo: 0, pagos: 0 };
  for (const i of impresiones) {
    if (i.anulada) continue;
    r.copias += i.copias;
    if (i.sin_cargo) r.sinCargo += i.copias;
    else if (i.a_cuenta) r.aCuenta += Number(i.importe);
    else r.enElMomento += Number(i.importe);
  }
  for (const p of pagos) if (!p.anulado) r.pagos += Number(p.importe);
  return r;
}

export const pesos = (n) =>
  `$${Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
