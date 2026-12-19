import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Seccion, boton, campo } from './Seccion';
import { validarFranja } from '../../services/configuracion';

const hhmm = (t) => String(t || '').slice(0, 5);

// R6: turnos y franjas. Las franjas son atajos para reservar rápido: cada reserva puede
// tener otro horario (el horario de la escuela es variable).
export function SeccionHorarios({ turnos, franjas, onGuardar, onBorrar, toastError }) {
  const [nuevoTurno, setNuevoTurno] = useState('');
  const [nuevaFranja, setNuevaFranja] = useState({});

  const agregarTurno = (e) => {
    e.preventDefault();
    if (!nuevoTurno.trim()) return;
    onGuardar('turnos', null, { nombre: nuevoTurno.trim(), orden: turnos.length + 1 }).then((ok) => ok && setNuevoTurno(''));
  };

  const agregarFranja = (turnoId) => (e) => {
    e.preventDefault();
    const f = { nombre: '', hora_inicio: '', hora_fin: '', ...nuevaFranja[turnoId], turno_id: turnoId };
    const error = validarFranja(f, franjas);
    if (error) return toastError(error);
    const orden = franjas.filter((x) => x.turno_id === turnoId).length + 1;
    onGuardar('franjas_horarias', null, { ...f, nombre: f.nombre.trim(), orden }).then((ok) => ok && setNuevaFranja({ ...nuevaFranja, [turnoId]: {} }));
  };

  const setCampo = (turnoId, c) => (e) => setNuevaFranja({ ...nuevaFranja, [turnoId]: { ...nuevaFranja[turnoId], [c]: e.target.value } });

  return (
    <Seccion titulo="Turnos y franjas" ayuda="Las franjas son atajos para reservar rápido. Cada reserva puede tener su propio horario.">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {turnos.map((t) => (
          <div key={t.id} className="border-2 border-primario-100 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-primario-900">{t.nombre}</h4>
              <button onClick={() => onBorrar('turnos', t, `el turno ${t.nombre} y sus franjas`)} title={`Borrar turno ${t.nombre}`} className="text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4" /></button>
            </div>
            {franjas.filter((f) => f.turno_id === t.id).length === 0 && <p className="text-sm text-gray-500">Sin franjas.</p>}
            <ul className="space-y-1">
              {franjas.filter((f) => f.turno_id === t.id).map((f) => (
                <li key={f.id} className="flex items-center justify-between text-sm bg-primario-50 rounded-lg px-3 py-1.5">
                  <span><b>{f.nombre}</b> · {hhmm(f.hora_inicio)} a {hhmm(f.hora_fin)}</span>
                  <button onClick={() => onBorrar('franjas_horarias', f, `la franja ${f.nombre}`)} title={`Borrar ${f.nombre}`} className="text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
            <form onSubmit={agregarFranja(t.id)} className="flex flex-wrap gap-2 items-center">
              <input placeholder="Nombre" aria-label={`Nombre de franja de ${t.nombre}`} className={`${campo} w-28`} value={nuevaFranja[t.id]?.nombre || ''} onChange={setCampo(t.id, 'nombre')} />
              <input type="time" aria-label="Desde" className={campo} value={nuevaFranja[t.id]?.hora_inicio || ''} onChange={setCampo(t.id, 'hora_inicio')} />
              <input type="time" aria-label="Hasta" className={campo} value={nuevaFranja[t.id]?.hora_fin || ''} onChange={setCampo(t.id, 'hora_fin')} />
              <button className={boton}>Agregar</button>
            </form>
          </div>
        ))}
      </div>
      <form onSubmit={agregarTurno} className="flex gap-2">
        <input placeholder="Nuevo turno (ej. Vespertino)" className={campo} value={nuevoTurno} onChange={(e) => setNuevoTurno(e.target.value)} />
        <button className={boton}>Agregar turno</button>
      </form>
    </Seccion>
  );
}
