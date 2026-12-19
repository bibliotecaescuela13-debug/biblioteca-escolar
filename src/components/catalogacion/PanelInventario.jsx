import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Gift, Upload } from 'lucide-react';
import { Input } from '../ui';
import { exportToCSV } from '../../lib/exportUtils';
import { hoyIso } from '../../lib/fechas';
import { aplicarImportacion, crearLote, filasLibroInventario, libroDeInventario, listarLotes, parseInventarioCSV } from '../../services/inventario';
import { PanelIngresoSerie } from './PanelIngresoSerie';
import { PanelRecuento } from './PanelRecuento';

const SECCIONES = [['serie', 'Ingreso en serie'], ['lotes', 'Lotes de donación'], ['recuento', 'Recuento'], ['libro', 'Libro de inventario']];

// Pestaña Inventario de Catalogación (spec 008 fase C).
export function PanelInventario({ bibliotecaId, libros, onReload, toastSuccess, toastError, confirmAction }) {
  const [seccion, setSeccion] = useState('serie');
  const [lotes, setLotes] = useState([]);
  const [lote, setLote] = useState({ donante: '', fecha: hoyIso(), observaciones: '' });
  const archivo = useRef(null);

  const cargarLotes = useCallback(async () => {
    try {
      setLotes(await listarLotes(bibliotecaId));
    } catch (err) {
      toastError(`No se cargaron los lotes: ${err.message}`);
    }
  }, [bibliotecaId, toastError]);
  useEffect(() => { cargarLotes(); }, [cargarLotes]);

  const guardarLote = async (e) => {
    e.preventDefault();
    try {
      await crearLote(bibliotecaId, lote);
      toastSuccess('Lote registrado. Elegilo en "Ingreso en serie" para cargar sus libros.');
      setLote({ donante: '', fecha: hoyIso(), observaciones: '' });
      cargarLotes();
    } catch (err) {
      toastError(err.message);
    }
  };

  const exportar = async () => {
    try {
      if (!exportToCSV(filasLibroInventario(await libroDeInventario(bibliotecaId)), `libro-de-inventario-${hoyIso()}`)) toastError('No hay ejemplares.');
    } catch (err) {
      toastError(err.message);
    }
  };

  const importar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const ejemplares = await libroDeInventario(bibliotecaId);
      const { filas, errores } = parseInventarioCSV(await file.text(), ejemplares.map((x) => x.inventario));
      if (errores.length) return toastError(`No se importó nada. ${errores.slice(0, 3).join('; ')}${errores.length > 3 ? ` (y ${errores.length - 3} más)` : ''}`);
      if (!filas.length) return toastError('El archivo no tiene cambios para aplicar.');
      const ok = await confirmAction({ title: 'Importar inventario', text: `Se actualizarán ${filas.length} ejemplares (inventario anterior y estado).`, confirmText: 'Importar' });
      if (!ok) return;
      await aplicarImportacion(bibliotecaId, filas, ejemplares);
      toastSuccess(`${filas.length} ejemplares actualizados.`);
    } catch (err) {
      toastError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SECCIONES.map(([id, texto]) => (
          <button key={id} type="button" onClick={() => setSeccion(id)} aria-pressed={seccion === id}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${seccion === id ? 'bg-secundario-600 text-white' : 'bg-white text-gray-700 hover:bg-secundario-50'}`}>
            {texto}
          </button>
        ))}
      </div>

      {seccion === 'serie' && <PanelIngresoSerie bibliotecaId={bibliotecaId} libros={libros} lotes={lotes} onReload={onReload} toastError={toastError} />}

      {seccion === 'lotes' && (
        <div className="space-y-4">
          <form onSubmit={guardarLote} className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-primario-500">
            <div className="flex flex-wrap gap-2">
              <Input required value={lote.donante} onChange={(e) => setLote((l) => ({ ...l, donante: e.target.value }))} placeholder="Donante (familia, editorial, Ministerio…)" className="flex-1 min-w-[16rem]" />
              <Input type="date" required value={lote.fecha} onChange={(e) => setLote((l) => ({ ...l, fecha: e.target.value }))} aria-label="Fecha" />
              <Input value={lote.observaciones} onChange={(e) => setLote((l) => ({ ...l, observaciones: e.target.value }))} placeholder="Observaciones" className="flex-1 min-w-[12rem]" />
              <button type="submit" className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold"><Gift className="w-4 h-4" /> Registrar lote</button>
            </div>
          </form>
          <ul className="bg-white rounded-2xl shadow-xl p-4 text-sm space-y-1">
            {lotes.length === 0 ? <li className="text-gray-500">Todavía no hay lotes.</li> : lotes.map((l) => (
              <li key={l.id}><strong>{l.donante}</strong> · {l.fecha}{l.observaciones ? ` · ${l.observaciones}` : ''}</li>
            ))}
          </ul>
        </div>
      )}

      {seccion === 'recuento' && <PanelRecuento bibliotecaId={bibliotecaId} onReload={onReload} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />}

      {seccion === 'libro' && (
        <div className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-primario-500">
          <p className="text-gray-700 text-sm">
            El libro de inventario lista todos los ejemplares, también los dados de baja. Para cargar los números de sello viejos:
            exportalo, completá la columna <code>inventario_anterior</code> (y <code>estado_fisico</code> si querés) en Excel y volvé a importarlo.
            Si una fila tiene un error, no se importa nada.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportar} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold"><Download className="w-4 h-4" /> Exportar CSV</button>
            <button type="button" onClick={() => archivo.current?.click()} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold"><Upload className="w-4 h-4" /> Importar CSV</button>
            <input ref={archivo} type="file" accept=".csv,text/csv" onChange={importar} className="hidden" aria-label="Archivo CSV" />
          </div>
        </div>
      )}
    </div>
  );
}
