import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Input, Select } from '../ui';
import { hoyIso } from '../../lib/fechas';
import {
  ESTADOS_FISICOS, MOTIVOS_BAJA, PROCEDENCIAS, actualizarEjemplar, agregarEjemplares, darDeBaja, formatoInventario, listarEjemplares,
} from '../../services/catalogo';

const etiqueta = (lista, v) => (lista.find(([k]) => k === v) || [v, v])[1];

// Ejemplares de un libro (spec 008 R1–R4): el inventario lo numera la base; no se borran, se dan de baja.
export function PanelEjemplares({ libro, onCambio, toastSuccess, toastError, confirmAction }) {
  const [ejemplares, setEjemplares] = useState([]);
  const [nuevo, setNuevo] = useState({ cantidad: '1', procedencia: 'compra', detalle: '' });
  const [baja, setBaja] = useState({});

  const cargar = useCallback(async () => {
    try {
      setEjemplares(await listarEjemplares(libro.id));
    } catch (err) {
      toastError(`No se pudieron cargar los ejemplares: ${err.message}`);
    }
  }, [libro.id, toastError]);

  useEffect(() => { cargar(); }, [cargar]);

  const hecho = async (accion, mensaje) => {
    try {
      await accion();
      if (mensaje) toastSuccess(mensaje);
      await cargar();
      onCambio?.();
    } catch (err) {
      toastError(err.message);
    }
  };

  const agregar = () => {
    const n = parseInt(nuevo.cantidad, 10);
    if (!(n >= 1 && n <= 200)) return toastError('Cantidad entre 1 y 200.');
    hecho(async () => {
      const nums = await agregarEjemplares(libro.id, n, nuevo.procedencia, nuevo.detalle);
      setNuevo((f) => ({ ...f, cantidad: '1', detalle: '' }));
      toastSuccess(`Inventario asignado: ${nums.map(formatoInventario).join(', ')}`);
    });
  };

  const darBaja = async (e) => {
    const motivo = baja[e.id];
    if (!motivo) return toastError('Elegí el motivo de la baja.');
    const ok = await confirmAction({
      title: 'Dar de baja ejemplar',
      text: `El ejemplar ${formatoInventario(e.inventario)} sale del stock. La baja no se puede deshacer.`,
      confirmText: 'Dar de baja',
    });
    if (ok) hecho(() => darDeBaja(e.id, motivo, null, hoyIso()), 'Ejemplar dado de baja.');
  };

  const activos = ejemplares.filter((e) => !e.baja_fecha).length;

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-secundario-500">
      <h3 className="text-xl font-bold text-gray-800">Ejemplares de «{libro.titulo}» <span className="text-gray-500 font-normal">({activos} en stock)</span></h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-600 border-b">
              {['Inventario', 'Inv. anterior', 'Estado', 'Procedencia', 'Ingreso', 'Baja'].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {ejemplares.map((e) => (
              <tr key={e.id} className={`border-b ${e.baja_fecha ? 'text-gray-400' : ''}`}>
                <td className="py-2 pr-3 font-mono font-bold">{formatoInventario(e.inventario)}</td>
                <td className="py-2 pr-3">
                  <input
                    defaultValue={e.inventario_anterior || ''}
                    disabled={Boolean(e.baja_fecha)}
                    onBlur={(ev) => ev.target.value !== (e.inventario_anterior || '') && hecho(() => actualizarEjemplar(e.id, { inventario_anterior: ev.target.value.trim() || null }))}
                    className="w-28 border rounded px-2 py-1"
                    aria-label="Inventario anterior"
                  />
                </td>
                <td className="py-2 pr-3">
                  <select
                    value={e.estado_fisico}
                    disabled={Boolean(e.baja_fecha)}
                    onChange={(ev) => hecho(() => actualizarEjemplar(e.id, { estado_fisico: ev.target.value }))}
                    className="border rounded px-2 py-1"
                    aria-label="Estado físico"
                  >
                    {ESTADOS_FISICOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </td>
                <td className="py-2 pr-3">{etiqueta(PROCEDENCIAS, e.procedencia)}{e.procedencia_detalle ? ` · ${e.procedencia_detalle}` : ''}</td>
                <td className="py-2 pr-3">{e.fecha_ingreso}</td>
                <td className="py-2 pr-3">
                  {e.baja_fecha ? (
                    <span className="text-red-600">{etiqueta(MOTIVOS_BAJA, e.baja_motivo)} · {e.baja_fecha}</span>
                  ) : (
                    <span className="flex gap-1">
                      <select value={baja[e.id] || ''} onChange={(ev) => setBaja((b) => ({ ...b, [e.id]: ev.target.value }))} className="border rounded px-2 py-1" aria-label="Motivo de baja">
                        <option value="">Motivo…</option>
                        {MOTIVOS_BAJA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                      </select>
                      <button type="button" onClick={() => darBaja(e)} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 font-semibold">Baja</button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="number" min="1" max="200" value={nuevo.cantidad} onChange={(e) => setNuevo((f) => ({ ...f, cantidad: e.target.value }))} className="w-24" aria-label="Cantidad" />
        <Select value={nuevo.procedencia} onChange={(e) => setNuevo((f) => ({ ...f, procedencia: e.target.value }))} options={PROCEDENCIAS.filter(([v]) => v !== 'desconocida')} />
        <Input value={nuevo.detalle} onChange={(e) => setNuevo((f) => ({ ...f, detalle: e.target.value }))} placeholder="Detalle (donante, resolución…)" />
        <button type="button" onClick={agregar} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold">
          <Plus className="w-4 h-4" /> Agregar ejemplares
        </button>
      </div>
    </div>
  );
}
