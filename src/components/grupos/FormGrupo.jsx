import React, { useState } from 'react';
import { TIPOS_GRUPO, nombreGrupo } from '../../services/grupos';
import { boton, botonSecundario, campo } from '../configuracion/Seccion';

export const GRUPO_VACIO = { tipo: 'grado', grado: '', seccion: '', turno_id: '', nombre: '', docente_id: '', integrantes: '', activo: true };

// Alta y edición (R8). El nombre se propone a partir de grado y sección mientras no se escriba a mano.
export function FormGrupo({ inicial, turnos, docentes, onGuardar, onCancelar, toastError }) {
  const [g, setG] = useState({ ...GRUPO_VACIO, ...inicial });
  const [nombreManual, setNombreManual] = useState(Boolean(inicial?.id) && inicial.nombre !== nombreGrupo(inicial.grado, inicial.seccion));

  const set = (c) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const sig = { ...g, [c]: valor };
    if ((c === 'grado' || c === 'seccion') && !nombreManual) sig.nombre = nombreGrupo(sig.grado, sig.seccion);
    setG(sig);
  };

  const enviar = (e) => {
    e.preventDefault();
    if (!g.nombre.trim()) return toastError('El grupo necesita un nombre.');
    const n = g.integrantes === '' ? null : Number(g.integrantes);
    if (n !== null && !(Number.isInteger(n) && n >= 0)) return toastError('Integrantes debe ser un número entero.');
    onGuardar(inicial?.id || null, {
      tipo: g.tipo,
      grado: g.grado?.toString().trim() || null,
      seccion: g.seccion?.toString().trim() || null,
      turno_id: g.turno_id || null,
      nombre: g.nombre.trim(),
      docente_id: g.docente_id || null,
      integrantes: n,
      activo: g.activo,
    });
  };

  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
      <h3 className="text-xl font-bold text-gray-800">{inicial?.id ? `Editar ${inicial.nombre}` : 'Nuevo grupo'}</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <label className="text-sm">Tipo<br />
          <select className={`${campo} w-full`} value={g.tipo} onChange={set('tipo')}>
            {TIPOS_GRUPO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm">Grado<br /><input className={`${campo} w-full`} placeholder="4" value={g.grado || ''} onChange={set('grado')} /></label>
        <label className="text-sm">Sección<br /><input className={`${campo} w-full`} placeholder="B" value={g.seccion || ''} onChange={set('seccion')} /></label>
        <label className="text-sm">Turno<br />
          <select className={`${campo} w-full`} value={g.turno_id || ''} onChange={set('turno_id')}>
            <option value="">—</option>
            {turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm col-span-2">Nombre visible *<br />
          <input className={`${campo} w-full`} value={g.nombre} onChange={(e) => { setNombreManual(true); setG({ ...g, nombre: e.target.value }); }} required />
        </label>
        <label className="text-sm">Docente a cargo<br />
          <select className={`${campo} w-full`} value={g.docente_id || ''} onChange={set('docente_id')}>
            <option value="">—</option>
            {docentes.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm">Integrantes<br /><input type="number" min="0" className={`${campo} w-full`} value={g.integrantes ?? ''} onChange={set('integrantes')} /></label>
      </div>
      {docentes.length === 0 && <p className="text-sm text-gray-600">No hay docentes cargados: agregalos en Usuarios con tipo "docente".</p>}
      <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
        <input type="checkbox" checked={g.activo} onChange={set('activo')} /> Activo
      </label>
      <div className="flex gap-2">
        <button className={boton}>Guardar grupo</button>
        <button type="button" onClick={onCancelar} className={botonSecundario}>Cancelar</button>
      </div>
    </form>
  );
}
