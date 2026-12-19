import React, { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { exportToCSV } from '../../lib/exportUtils';
import { campo, botonSecundario } from '../configuracion/Seccion';
import { pesos } from '../../services/impresiones';
import { mensajeDeError } from '../../services/configuracion';
import {
  cargarAnios, cargarDatosAnio, deudas, detalleImpresiones, detalleUsos, impresionesPorMes, usosPor,
} from '../../services/estadisticas';

const VISTAS_USOS = [
  { id: 'servicio_id', titulo: 'Usos por servicio', lista: 'servicios' },
  { id: 'grupo_id', titulo: 'Usos por grupo', lista: 'grupos' },
  { id: 'docente_id', titulo: 'Usos por docente', lista: 'usuarios' },
  { id: 'espacio_id', titulo: 'Usos por espacio', lista: 'espacios' },
];

function Tabla({ titulo, columnas, filas, archivo, toastError }) {
  const exportar = () => exportToCSV(filas, archivo) || toastError('No hay datos para exportar.');
  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-2 overflow-x-auto">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-primario-900">{titulo}</h3>
        <button type="button" onClick={exportar} className={`${botonSecundario} flex items-center gap-1`} aria-label={`Exportar ${titulo}`}>
          <Download className="w-4 h-4" /> CSV
        </button>
      </div>
      {filas.length === 0 ? <p className="text-sm text-gray-500">Sin datos.</p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500">
            {columnas.map((c) => <th key={c.k} className={`py-1 ${c.num ? 'text-right' : ''}`}>{c.t}</th>)}
          </tr></thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i} className="border-t">
                {columnas.map((c) => <td key={c.k} className={`py-1 ${c.num ? 'text-right' : ''}`}>{c.f ? c.f(f[c.k]) : f[c.k]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const COLS_USOS = [
  { k: 'nombre', t: 'Nombre' }, { k: 'total', t: 'Usos', num: true }, { k: 'realizados', t: 'Realizados', num: true },
  { k: 'ausentes', t: 'Ausentes', num: true }, { k: 'asistentes', t: 'Asistentes', num: true },
];
const COLS_MES = [
  { k: 'mes', t: 'Mes' }, { k: 'copias', t: 'Copias', num: true }, { k: 'sin_cargo', t: 'Sin cargo', num: true },
  { k: 'en_el_momento', t: 'Cobrado', num: true, f: pesos }, { k: 'a_cuenta', t: 'A cuenta', num: true, f: pesos },
  { k: 'pagos', t: 'Pagos', num: true, f: pesos },
];

// Estadísticas por año lectivo (spec 007, T10 — R22), exportables a CSV.
export function EstadisticasAnio({ bibliotecaId, toastError }) {
  const [anios, setAnios] = useState(null);
  const [anioId, setAnioId] = useState('');
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    cargarAnios(bibliotecaId)
      .then((a) => {
        setAnios(a);
        setAnioId((a.find((x) => x.estado === 'abierto') || a[0])?.id || '');
      })
      .catch((e) => toastError(`Error cargando años: ${mensajeDeError(e)}`));
  }, [bibliotecaId]);

  useEffect(() => {
    if (!anioId) return;
    setDatos(null);
    cargarDatosAnio(bibliotecaId, anioId).then(setDatos).catch((e) => toastError(mensajeDeError(e)));
  }, [anioId]);

  if (!anios) return null;
  if (anios.length === 0) return <p className="text-sm text-gray-600">Todavía no hay años lectivos: crealo en Configuración.</p>;
  const anio = anios.find((a) => a.id === anioId);
  const pref = `${anio?.anio || 'anio'}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-primario-900">Estadísticas del año</h2>
        <select aria-label="Año lectivo" className={campo} value={anioId} onChange={(e) => setAnioId(e.target.value)}>
          {anios.map((a) => <option key={a.id} value={a.id}>{a.anio}{a.estado === 'cerrado' ? ' (cerrado)' : ''}</option>)}
        </select>
        {datos && (
          <span className="flex gap-2">
            <button type="button" className={botonSecundario} onClick={() => exportToCSV(detalleUsos(datos.usos, datos), `usos-${pref}`) || toastError('No hay usos.')}>Detalle de usos (CSV)</button>
            <button type="button" className={botonSecundario} onClick={() => exportToCSV(detalleImpresiones(datos.impresiones, datos.usuarios), `impresiones-${pref}`) || toastError('No hay impresiones.')}>Detalle de impresiones (CSV)</button>
          </span>
        )}
      </div>
      {!datos ? <Loader2 className="animate-spin text-primario-600" /> : (
        <div className="grid lg:grid-cols-2 gap-4">
          {VISTAS_USOS.map((v) => (
            <Tabla key={v.id} titulo={v.titulo} columnas={COLS_USOS} toastError={toastError}
              archivo={`${v.titulo.toLowerCase().replaceAll(' ', '-')}-${pref}`}
              filas={usosPor(datos.usos, v.id, datos[v.lista])} />
          ))}
          <Tabla titulo="Impresiones por mes" columnas={COLS_MES} toastError={toastError} archivo={`impresiones-por-mes-${pref}`}
            filas={impresionesPorMes(datos.impresiones, datos.pagos)} />
          <Tabla titulo="Deudas pendientes (todas las fechas)" columnas={[{ k: 'nombre', t: 'Docente' }, { k: 'saldo', t: 'Saldo', num: true, f: pesos }]}
            toastError={toastError} archivo={`deudas-${pref}`} filas={deudas(datos.saldos)} />
        </div>
      )}
    </div>
  );
}
