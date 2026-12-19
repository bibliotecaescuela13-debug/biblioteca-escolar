import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Loader2, Lock, Plus, UserCheck } from 'lucide-react';
import { ActionButtons, SimpleTable } from '../components/ui';
import { FormGrupo, GRUPO_VACIO } from '../components/grupos/FormGrupo';
import { CopiarGrupos } from '../components/grupos/CopiarGrupos';
import { boton, botonSecundario, campo } from '../components/configuracion/Seccion';
import { borrarGrupo, cargarGrupos, crearGrupos, guardarGrupo, validarNombres } from '../services/grupos';
import { mensajeDeError } from '../services/configuracion';

// Grupos por año lectivo (spec 007, T7).
export function ModuloGrupos({ bibliotecaId, toastSuccess, toastError, confirmAction }) {
  const [datos, setDatos] = useState(null);
  const [anioId, setAnioId] = useState(null);
  const [editando, setEditando] = useState(null);
  const [copiarDe, setCopiarDe] = useState(null);

  const cargar = async () => {
    try {
      const d = await cargarGrupos(bibliotecaId);
      setDatos(d);
      setAnioId((actual) => actual || d.anios.find((a) => a.estado === 'abierto')?.id || d.anios[0]?.id || null);
    } catch (e) {
      toastError(`Error cargando grupos: ${mensajeDeError(e)}`);
    }
  };

  useEffect(() => {
    cargar();
  }, [bibliotecaId]);

  const anio = datos?.anios.find((a) => a.id === anioId);
  const soloLectura = anio?.estado !== 'abierto';
  const grupos = useMemo(() => (datos?.grupos || []).filter((g) => g.anio_lectivo_id === anioId), [datos, anioId]);
  const anteriores = (datos?.anios || []).filter((a) => a.id !== anioId && datos.grupos.some((g) => g.anio_lectivo_id === a.id));
  const nombreDe = (lista, id) => lista.find((x) => x.id === id)?.nombre || '—';

  const guardar = async (id, fila) => {
    const error = validarNombres([fila], grupos.filter((g) => g.id !== id));
    if (error) return toastError(error);
    try {
      await guardarGrupo(id, id ? fila : { ...fila, anio_lectivo_id: anioId }, bibliotecaId);
      toastSuccess(id ? 'Grupo actualizado.' : 'Grupo creado.');
      setEditando(null);
      await cargar();
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  const borrar = async (g) => {
    const ok = await confirmAction({ title: 'Borrar grupo', text: `Se borrará ${g.nombre}. Si ya tiene reservas, desactivalo en su lugar.`, confirmText: 'Sí, borrar' });
    if (!ok) return;
    try {
      await borrarGrupo(g.id);
      toastSuccess('Grupo borrado.');
      await cargar();
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  const copiar = async (filas) => {
    const error = validarNombres(filas, grupos);
    if (error) return toastError(error);
    try {
      // "incluir" es solo de la pantalla de copia: no va a la base.
      const nuevas = filas.map((f) => {
        const fila = { ...f, anio_lectivo_id: anioId };
        delete fila.incluir;
        return fila;
      });
      await crearGrupos(nuevas, bibliotecaId);
      toastSuccess(`${filas.length} grupos creados. Ahora asigná los docentes.`);
      setCopiarDe(null);
      await cargar();
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  if (!datos) return <div className="flex items-center gap-2 text-primario-800"><Loader2 className="w-5 h-5 animate-spin" /> Cargando grupos…</div>;
  if (!datos.anios.length) return <p className="bg-white rounded-xl shadow p-6">Primero abrí un año lectivo en Configuración.</p>;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3"><UserCheck className="w-8 h-8 text-primario-600" /> Grupos</h2>
        <select aria-label="Año lectivo" className={campo} value={anioId || ''} onChange={(e) => { setAnioId(e.target.value); setEditando(null); setCopiarDe(null); }}>
          {datos.anios.map((a) => <option key={a.id} value={a.id}>{a.anio}{a.estado === 'cerrado' ? ' (cerrado)' : ''}</option>)}
        </select>
      </div>

      {soloLectura ? (
        <p className="flex items-center gap-2 bg-gray-100 text-gray-700 rounded-lg px-4 py-2 text-sm"><Lock className="w-4 h-4" /> El año {anio?.anio} está cerrado: solo lectura.</p>
      ) : (
        !editando && !copiarDe && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setEditando({ ...GRUPO_VACIO })} className={`${boton} flex items-center gap-1`}><Plus className="w-4 h-4" /> Nuevo grupo</button>
            {anteriores.map((a) => (
              <button key={a.id} onClick={() => setCopiarDe(a)} className={`${botonSecundario} flex items-center gap-1`}><Copy className="w-4 h-4" /> Copiar de {a.anio}</button>
            ))}
          </div>
        )
      )}

      {editando && <FormGrupo inicial={editando} turnos={datos.turnos} docentes={datos.docentes} onGuardar={guardar} onCancelar={() => setEditando(null)} toastError={toastError} />}
      {copiarDe && (
        <CopiarGrupos anioOrigen={copiarDe} gruposOrigen={datos.grupos.filter((g) => g.anio_lectivo_id === copiarDe.id)} anioDestino={anio} onCopiar={copiar} onCancelar={() => setCopiarDe(null)} />
      )}

      {grupos.length === 0 ? (
        <p className="bg-white rounded-xl shadow p-6 text-gray-600">No hay grupos en {anio?.anio}.</p>
      ) : (
        <SimpleTable
          headers={['Grupo', 'Turno', 'Docente', 'Integrantes', 'Estado', 'Acciones']}
          rows={grupos.map((g) => [
            g.nombre,
            nombreDe(datos.turnos, g.turno_id),
            nombreDe(datos.docentes, g.docente_id),
            g.integrantes ?? '—',
            g.activo ? 'Activo' : 'Inactivo',
            soloLectura ? '—' : <ActionButtons key={g.id} onEdit={() => setEditando(g)} onDelete={() => borrar(g)} />,
          ])}
        />
      )}
    </section>
  );
}
