import React, { useState } from 'react';
import { CheckCircle2, UserX, XCircle } from 'lucide-react';
import { boton, botonSecundario, campo } from '../configuracion/Seccion';
import { ESTADOS, validarUso } from '../../services/agenda';
import { etiquetaDia, hhmm } from '../../lib/fechas';

// Reservar o registrar un uso (R10) y, si ya existe, confirmarlo (R12, R15).
export function FormUso({ inicial, datos, espacio, onGuardar, onCancelar, toastError }) {
  const [u, setU] = useState({
    grupo_id: '', servicio_id: datos.servicios[0]?.id || '', docente_id: '', asistentes: '', observaciones: '',
    ...inicial,
    hora_inicio: hhmm(inicial.hora_inicio),
    hora_fin: hhmm(inicial.hora_fin),
  });
  const existente = Boolean(inicial.id);

  const set = (c) => (e) => {
    const sig = { ...u, [c]: e.target.value };
    // El docente a cargo del grupo se propone como responsable (R11), editable.
    if (c === 'grupo_id' && !u.docente_id) sig.docente_id = datos.grupos.find((g) => g.id === e.target.value)?.docente_id || '';
    setU(sig);
  };

  const enviar = (estado) => {
    const error = validarUso(u, datos.anio);
    if (error) return toastError(error);
    onGuardar(inicial.id || null, {
      fecha: u.fecha,
      hora_inicio: u.hora_inicio,
      hora_fin: u.hora_fin,
      franja_id: u.franja_id || null,
      espacio_id: espacio.id,
      servicio_id: u.servicio_id,
      grupo_id: u.grupo_id,
      docente_id: u.docente_id,
      asistentes: u.asistentes === '' || u.asistentes == null ? null : Number(u.asistentes),
      observaciones: u.observaciones?.trim() || null,
      estado: estado || u.estado || 'reservado',
      anio_lectivo_id: datos.anio.id,
    });
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-bold text-gray-800">{existente ? 'Reserva' : 'Nueva reserva'} · {espacio.nombre} · {etiquetaDia(u.fecha)}</h3>
        {existente && <span className={`text-xs font-bold px-2 py-1 rounded-full border ${ESTADOS[inicial.estadoVisible].clase}`}>{ESTADOS[inicial.estadoVisible].etiqueta}</span>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <label className="text-sm">Fecha<br /><input type="date" className={`${campo} w-full`} value={u.fecha} onChange={set('fecha')} /></label>
        <label className="text-sm">Desde<br /><input type="time" className={`${campo} w-full`} value={u.hora_inicio} onChange={set('hora_inicio')} /></label>
        <label className="text-sm">Hasta<br /><input type="time" className={`${campo} w-full`} value={u.hora_fin} onChange={set('hora_fin')} /></label>
        <label className="text-sm">Asistentes<br /><input type="number" min="0" className={`${campo} w-full`} value={u.asistentes ?? ''} onChange={set('asistentes')} /></label>
        <label className="text-sm col-span-2">Grupo *<br />
          <select className={`${campo} w-full`} value={u.grupo_id} onChange={set('grupo_id')}>
            <option value="">—</option>
            {datos.grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm">Servicio *<br />
          <select className={`${campo} w-full`} value={u.servicio_id} onChange={set('servicio_id')}>
            {datos.servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm">Docente responsable *<br />
          <select className={`${campo} w-full`} value={u.docente_id || ''} onChange={set('docente_id')}>
            <option value="">—</option>
            {datos.docentes.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm col-span-2 md:col-span-4">Observaciones<br /><input className={`${campo} w-full`} value={u.observaciones || ''} onChange={set('observaciones')} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={boton}>{existente ? 'Guardar cambios' : 'Reservar'}</button>
        {existente && inicial.estado !== 'realizado' && (
          <button type="button" onClick={() => enviar('realizado')} className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-3 py-2 rounded-lg"><CheckCircle2 className="w-4 h-4" /> Realizado</button>
        )}
        {existente && inicial.estado !== 'ausente' && (
          <button type="button" onClick={() => enviar('ausente')} className="flex items-center gap-1 border-2 border-red-300 text-red-700 hover:bg-red-50 text-sm font-semibold px-3 py-1.5 rounded-lg"><UserX className="w-4 h-4" /> No vino</button>
        )}
        {existente && inicial.estado !== 'cancelado' && (
          <button type="button" onClick={() => enviar('cancelado')} className="flex items-center gap-1 border-2 border-gray-300 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-3 py-1.5 rounded-lg"><XCircle className="w-4 h-4" /> Cancelar reserva</button>
        )}
        <button type="button" onClick={onCancelar} className={botonSecundario}>Cerrar</button>
      </div>
    </form>
  );
}
