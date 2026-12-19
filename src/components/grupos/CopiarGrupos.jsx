import React, { useState } from 'react';
import { proponerCopia } from '../../services/grupos';
import { Seccion, boton, botonSecundario, campo } from '../configuracion/Seccion';

// R4: copiar los grupos de un año anterior al año abierto, con el grado avanzado.
// Todo es editable y se puede excluir cada fila (p. ej. los que egresan).
export function CopiarGrupos({ anioOrigen, gruposOrigen, anioDestino, onCopiar, onCancelar }) {
  const [filas, setFilas] = useState(() => proponerCopia(gruposOrigen));
  const set = (i, c) => (e) => setFilas(filas.map((f, j) => (j === i ? { ...f, [c]: e.target.type === 'checkbox' ? e.target.checked : e.target.value } : f)));
  const elegidas = filas.filter((f) => f.incluir);

  return (
    <Seccion titulo={`Copiar grupos de ${anioOrigen.anio} a ${anioDestino.anio}`} ayuda="El grado avanza uno. Revisá los nombres, destildá los que egresan y después asigná los docentes.">
      <div className="space-y-1 max-h-96 overflow-y-auto">
        {filas.map((f, i) => (
          <div key={i} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1 ${f.incluir ? 'bg-primario-50' : 'bg-gray-100 opacity-60'}`}>
            <input type="checkbox" checked={f.incluir} onChange={set(i, 'incluir')} aria-label={`Incluir ${f.nombre}`} />
            <input className={`${campo} w-20`} value={f.grado || ''} onChange={set(i, 'grado')} aria-label="Grado" />
            <input className={`${campo} flex-1`} value={f.nombre} onChange={set(i, 'nombre')} aria-label="Nombre" />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => onCopiar(elegidas)} disabled={!elegidas.length} className={boton}>Crear {elegidas.length} grupos en {anioDestino.anio}</button>
        <button onClick={onCancelar} className={botonSecundario}>Cancelar</button>
      </div>
    </Seccion>
  );
}
