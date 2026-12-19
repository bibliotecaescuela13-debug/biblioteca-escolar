import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Seccion, boton, campo } from './Seccion';

// R7: espacios y servicios. Se desactivan; borrar solo si nunca se usaron (la FK lo impide).
export function SeccionLista({ titulo, ayuda, tabla, filas, ejemplo, onGuardar, onBorrar }) {
  const [nombre, setNombre] = useState('');

  const agregar = (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    onGuardar(tabla, null, { nombre: nombre.trim() }).then((ok) => ok && setNombre(''));
  };

  return (
    <Seccion titulo={titulo} ayuda={ayuda}>
      <ul className="space-y-1">
        {filas.map((f) => (
          <li key={f.id} className={`flex items-center justify-between gap-2 text-sm rounded-lg px-3 py-1.5 ${f.activo ? 'bg-primario-50' : 'bg-gray-100 text-gray-500'}`}>
            <span>{f.nombre}{!f.activo && ' (inactivo)'}</span>
            <span className="flex items-center gap-3">
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={f.activo} onChange={() => onGuardar(tabla, f.id, { activo: !f.activo })} aria-label={`${f.nombre} activo`} />
                activo
              </label>
              <button onClick={() => onBorrar(tabla, f, f.nombre)} title={`Borrar ${f.nombre}`} className="text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4" /></button>
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={agregar} className="flex gap-2">
        <input placeholder={ejemplo} aria-label={`Nuevo en ${titulo}`} className={`${campo} flex-1`} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button className={boton}>Agregar</button>
      </form>
    </Seccion>
  );
}
