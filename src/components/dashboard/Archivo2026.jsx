import React, { useState } from 'react';
import { Archive, Download } from 'lucide-react';
import { exportToCSV } from '../../lib/exportUtils';
import { botonSecundario } from '../configuracion/Seccion';
import { mensajeDeError } from '../../services/configuracion';
import { ARCHIVO_2026, cargarArchivo2026, filasExportables } from '../../services/estadisticas';

// Año 2026 en el formato anterior: solo lectura y exportación (spec 007 T4, CA7).
export function Archivo2026({ bibliotecaId, toastError }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);

  const abrir = async () => {
    setCargando(true);
    try {
      setDatos(await cargarArchivo2026(bibliotecaId));
    } catch (e) {
      toastError(`Error leyendo el archivo: ${mensajeDeError(e)}`);
    } finally {
      setCargando(false);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-primario-900 flex items-center gap-2"><Archive className="w-5 h-5" /> Año 2026 (formato anterior)</h3>
        {!datos && <button type="button" className={botonSecundario} onClick={abrir} disabled={cargando}>{cargando ? 'Cargando…' : 'Ver archivo'}</button>}
      </div>
      <p className="text-xs text-gray-500">Registros de impresión, video y lectura anteriores a 2027. Son de solo lectura: se consultan y exportan, no se modifican.</p>
      {datos && (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ARCHIVO_2026.map((a) => (
            <li key={a.tabla} className="border-2 border-primario-100 rounded-lg p-3 flex items-center justify-between gap-2">
              <span>
                <span className="block text-xs text-gray-500">{a.titulo}</span>
                <strong className="text-lg text-primario-900">{datos[a.tabla].length}</strong>
              </span>
              <button type="button" aria-label={`Exportar ${a.titulo} 2026`} className={`${botonSecundario} flex items-center gap-1`}
                onClick={() => exportToCSV(filasExportables(datos[a.tabla]), `${a.tabla}`) || toastError('No hay registros.')}>
                <Download className="w-4 h-4" /> CSV
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
