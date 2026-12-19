import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, Download } from 'lucide-react';
import { Input } from '../ui';
import { EscanerInventario } from '../prestamos/EscanerInventario';
import { exportToCSV } from '../../lib/exportUtils';
import { hoyIso } from '../../lib/fechas';
import { buscarPorInventario, darDeBaja, formatoInventario, leerInventario } from '../../services/catalogo';
import {
  cerrarRecuento, escaneadosRecuento, faltantesRecuento, iniciarRecuento, recuentoAbierto, registrarEnRecuento,
} from '../../services/inventario';

// Recuento de inventario (spec 008 R19, CA8): se escanea lo que está en el estante y el sistema
// lista los faltantes (sin baja, sin préstamo abierto y sin escanear), para revisar o dar de baja.
export function PanelRecuento({ bibliotecaId, onReload, toastSuccess, toastError, confirmAction }) {
  const [recuento, setRecuento] = useState(null);
  const [nota, setNota] = useState('');
  const [escaneados, setEscaneados] = useState(new Set());
  const [registro, setRegistro] = useState([]); // últimos escaneos, para ver qué pasó
  const [faltantes, setFaltantes] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await recuentoAbierto(bibliotecaId);
      setRecuento(r);
      setEscaneados(new Set(r ? await escaneadosRecuento(r.id) : []));
    } catch (err) {
      toastError(err.message);
    }
  }, [bibliotecaId, toastError]);
  useEffect(() => { cargar(); }, [cargar]);

  const anotar = (texto, ok) => setRegistro((l) => [{ texto, ok, t: Date.now() }, ...l].slice(0, 8));

  const iniciar = async () => {
    try {
      setRecuento(await iniciarRecuento(bibliotecaId, nota));
      setEscaneados(new Set());
      setFaltantes(null);
      setRegistro([]);
    } catch (err) {
      toastError(err.message);
    }
  };

  const alEscanear = async (codigo) => {
    const inventario = leerInventario(codigo);
    if (!inventario) return anotar(`«${String(codigo).trim()}» no es un inventario`, false);
    const inv = formatoInventario(inventario);
    try {
      const { ejemplar } = await buscarPorInventario(bibliotecaId, inventario);
      if (!ejemplar) return anotar(`${inv}: no existe en esta biblioteca`, false);
      if (ejemplar.baja_fecha) return anotar(`${inv}: está dado de baja (revisalo)`, false);
      if (escaneados.has(ejemplar.id)) return anotar(`${inv}: ya estaba contado`, true);
      await registrarEnRecuento(recuento.id, ejemplar.id, bibliotecaId);
      setEscaneados((s) => new Set(s).add(ejemplar.id));
      anotar(`${inv} · ${ejemplar.libros?.titulo || ''}`, true);
    } catch (err) {
      toastError(err.message);
    }
  };

  const verFaltantes = async () => {
    try {
      setFaltantes(await faltantesRecuento(recuento.id));
    } catch (err) {
      toastError(err.message);
    }
  };

  const bajaPorExtravio = async (f) => {
    const ok = await confirmAction({
      title: 'Dar de baja por extravío',
      text: `El ejemplar ${formatoInventario(f.inventario)} («${f.titulo}») sale del stock. No se puede deshacer.`,
      confirmText: 'Dar de baja',
    });
    if (!ok) return;
    try {
      await darDeBaja(f.ejemplar_id, 'extravio', 'No encontrado en el recuento', hoyIso());
      setFaltantes((l) => l.filter((x) => x.ejemplar_id !== f.ejemplar_id));
      onReload();
      toastSuccess('Ejemplar dado de baja.');
    } catch (err) {
      toastError(err.message);
    }
  };

  const cerrar = async () => {
    const ok = await confirmAction({
      title: 'Cerrar recuento',
      text: 'Un recuento cerrado no se puede reabrir ni sumar escaneos. Exportá antes los faltantes si los necesitás.',
      confirmText: 'Cerrar recuento',
    });
    if (!ok) return;
    try {
      await cerrarRecuento(recuento.id);
      toastSuccess('Recuento cerrado.');
      setRecuento(null);
      setFaltantes(null);
    } catch (err) {
      toastError(err.message);
    }
  };

  if (!recuento) {
    return (
      <div className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-primario-500">
        <p className="text-gray-700">Recorré los estantes escaneando cada ejemplar. Al final, el sistema lista los que no aparecieron y no están prestados.</p>
        <div className="flex flex-wrap gap-2">
          <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota (ej. fin de año 2027)" />
          <button type="button" onClick={iniciar} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">
            <ClipboardCheck className="w-4 h-4" /> Iniciar recuento
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-semibold text-gray-800">
          Recuento abierto {recuento.nota ? `«${recuento.nota}» ` : ''}desde {new Date(recuento.iniciado_en).toLocaleDateString('es-AR')} · <span className="text-primario-700">{escaneados.size} escaneados</span>
        </p>
        <button type="button" onClick={verFaltantes} className="px-4 py-2 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold">Ver faltantes</button>
        <button type="button" onClick={cerrar} className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 font-semibold">Cerrar recuento</button>
      </div>
      <EscanerInventario onCodigo={alEscanear} toastError={toastError} ayuda="Cada ejemplar escaneado queda contado. Repetir uno no suma dos veces." />
      {registro.length > 0 && (
        <ul className="bg-white rounded-xl shadow p-3 text-sm space-y-1" aria-label="Últimos escaneos">
          {registro.map((r) => <li key={r.t} className={r.ok ? 'text-green-700' : 'text-red-600'}>{r.ok ? '✓' : '✗'} {r.texto}</li>)}
        </ul>
      )}
      {faltantes && (
        <div className="bg-white rounded-2xl shadow-xl p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-gray-800">Faltantes: {faltantes.length}</h3>
            {faltantes.length > 0 && (
              <button
                type="button"
                onClick={() => exportToCSV(faltantes.map((f) => ({ inventario: formatoInventario(f.inventario), inventario_anterior: f.inventario_anterior || '', titulo: f.titulo, autor: f.autor || '', signatura: f.signatura || '' })), `faltantes-${hoyIso()}`)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-semibold"
              >
                <Download className="w-4 h-4" /> Exportar CSV
              </button>
            )}
          </div>
          {faltantes.length === 0 ? <p className="text-green-700">Todo lo que no está prestado apareció en el estante.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-gray-600 border-b">{['Inventario', 'Título', 'Signatura', ''].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
              <tbody>
                {faltantes.map((f) => (
                  <tr key={f.ejemplar_id} className="border-b">
                    <td className="py-2 pr-3 font-mono font-bold">{formatoInventario(f.inventario)}</td>
                    <td className="py-2 pr-3">{f.titulo}{f.autor ? ` — ${f.autor}` : ''}</td>
                    <td className="py-2 pr-3 font-mono">{f.signatura || ''}</td>
                    <td className="py-2 pr-3">
                      <button type="button" onClick={() => bajaPorExtravio(f)} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold">Baja por extravío</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
