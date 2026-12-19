import React, { useState } from 'react';
import { Seccion, boton, botonSecundario, campo } from './Seccion';
import { proponerAnioSiguiente, validarAnio } from '../../services/configuracion';

// R1, R3, R5: un año abierto por biblioteca; cerrar lo deja de solo lectura.
export function SeccionAnios({ anios, onGuardar, onCerrar, toastError }) {
  const abierto = anios.find((a) => a.estado === 'abierto');
  const [fechas, setFechas] = useState(abierto ? { fecha_inicio: abierto.fecha_inicio, fecha_fin: abierto.fecha_fin } : null);
  const [nuevo, setNuevo] = useState(null);

  const guardarFechas = (e) => {
    e.preventDefault();
    const error = validarAnio({ anio: abierto.anio, ...fechas });
    if (error) return toastError(error);
    onGuardar('anios_lectivos', abierto.id, fechas);
  };

  const abrirNuevo = (e) => {
    e.preventDefault();
    const fila = { ...nuevo, anio: Number(nuevo.anio) };
    const error = validarAnio(fila);
    if (error) return toastError(error);
    onGuardar('anios_lectivos', null, fila).then((ok) => ok && setNuevo(null));
  };

  return (
    <Seccion titulo="Año lectivo" ayuda="Cada año es un ejercicio nuevo. Un año cerrado queda de solo lectura; las deudas siguen vigentes en el año nuevo.">
      {abierto && fechas ? (
        <form onSubmit={guardarFechas} className="flex flex-wrap items-end gap-3">
          <p className="font-bold text-lg text-primario-900 w-full">Año {abierto.anio} <span className="text-sm text-green-700">· abierto</span></p>
          <label className="text-sm">Inicio<br /><input type="date" className={campo} value={fechas.fecha_inicio} onChange={(e) => setFechas({ ...fechas, fecha_inicio: e.target.value })} /></label>
          <label className="text-sm">Fin<br /><input type="date" className={campo} value={fechas.fecha_fin} onChange={(e) => setFechas({ ...fechas, fecha_fin: e.target.value })} /></label>
          <button className={boton}>Guardar fechas</button>
          <button type="button" onClick={() => onCerrar(abierto)} className="ml-auto border-2 border-red-300 text-red-700 hover:bg-red-50 text-sm font-semibold px-3 py-2 rounded-lg">
            Cerrar año {abierto.anio}
          </button>
        </form>
      ) : (
        <p className="text-sm text-gray-700">No hay un año abierto: abrí uno para registrar grupos, reservas e impresiones.</p>
      )}

      {!abierto && !nuevo && (
        <button onClick={() => setNuevo(proponerAnioSiguiente(anios))} className={boton}>Abrir año nuevo</button>
      )}
      {nuevo && (
        <form onSubmit={abrirNuevo} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Año<br /><input type="number" className={`${campo} w-24`} value={nuevo.anio} onChange={(e) => setNuevo({ ...nuevo, anio: e.target.value })} /></label>
          <label className="text-sm">Inicio<br /><input type="date" className={campo} value={nuevo.fecha_inicio} onChange={(e) => setNuevo({ ...nuevo, fecha_inicio: e.target.value })} /></label>
          <label className="text-sm">Fin<br /><input type="date" className={campo} value={nuevo.fecha_fin} onChange={(e) => setNuevo({ ...nuevo, fecha_fin: e.target.value })} /></label>
          <button className={boton}>Abrir</button>
          <button type="button" onClick={() => setNuevo(null)} className={botonSecundario}>Cancelar</button>
        </form>
      )}

      {anios.some((a) => a.estado === 'cerrado') && (
        <p className="text-sm text-gray-500">Cerrados: {anios.filter((a) => a.estado === 'cerrado').map((a) => a.anio).join(', ')}</p>
      )}
    </Seccion>
  );
}
