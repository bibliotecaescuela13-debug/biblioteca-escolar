import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react';
import { FormUso } from '../components/agenda/FormUso';
import { campo, botonSecundario } from '../components/configuracion/Seccion';
import { ESTADOS, cargarAgenda, cargarUsos, choqueCon, estadoVisible, franjasLibres, guardarUso } from '../services/agenda';
import { mensajeDeError } from '../services/configuracion';
import { etiquetaDia, hhmm, hoyIso, lunesDe, sumarDias } from '../lib/fechas';

const DIAS_HABILES = 5;
const MENSAJE_ESTADO = {
  reservado: 'Reserva actualizada.',
  realizado: 'Uso confirmado como realizado.',
  ausente: 'Marcado como ausente.',
  cancelado: 'Reserva cancelada: el horario quedó libre.',
};

// Agenda semanal por espacio (spec 007, T8 — R10 a R15, R21).
export function ModuloAgenda({ bibliotecaId, toastSuccess, toastError }) {
  const [datos, setDatos] = useState(null);
  const [espacioId, setEspacioId] = useState(null);
  const [lunes, setLunes] = useState(lunesDe(hoyIso()));
  const [usos, setUsos] = useState([]);
  const [editando, setEditando] = useState(null);
  const hoy = hoyIso();
  const dias = useMemo(() => Array.from({ length: DIAS_HABILES }, (_, i) => sumarDias(lunes, i)), [lunes]);

  useEffect(() => {
    cargarAgenda(bibliotecaId)
      .then((d) => {
        setDatos(d);
        setEspacioId(d.espacios[0]?.id || null);
      })
      .catch((e) => toastError(`Error cargando la agenda: ${mensajeDeError(e)}`));
  }, [bibliotecaId]);

  const recargarUsos = async () => {
    if (!espacioId) return;
    try {
      setUsos(await cargarUsos(bibliotecaId, espacioId, dias[0], dias[dias.length - 1]));
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  useEffect(() => {
    recargarUsos();
  }, [espacioId, lunes]);

  const guardar = async (id, fila) => {
    const delDia = usos.filter((x) => x.fecha === fila.fecha);
    const choque = fila.estado !== 'cancelado' && fila.espacio_id === espacioId && choqueCon({ ...fila, id }, delDia);
    if (choque) {
      const g = datos.grupos.find((x) => x.id === choque.grupo_id)?.nombre || 'otro grupo';
      return toastError(`Se superpone con ${g} (${hhmm(choque.hora_inicio)} a ${hhmm(choque.hora_fin)}).`);
    }
    try {
      await guardarUso(id, fila, bibliotecaId);
      toastSuccess(id ? MENSAJE_ESTADO[fila.estado] : 'Reserva registrada.');
      setEditando(null);
      await recargarUsos();
    } catch (e) {
      // 23P01: otra persona tomó ese horario entre que se cargó la agenda y se guardó.
      toastError(e.code === '23P01' ? 'Ese horario se acaba de ocupar. Actualizá la agenda.' : mensajeDeError(e));
      await recargarUsos();
    }
  };

  if (!datos) return <div className="flex items-center gap-2 text-primario-800"><Loader2 className="w-5 h-5 animate-spin" /> Cargando agenda…</div>;
  if (!datos.anio) return <p className="bg-white rounded-xl shadow p-6">No hay un año lectivo abierto: abrilo en Configuración.</p>;
  if (!datos.espacios.length) return <p className="bg-white rounded-xl shadow p-6">No hay espacios activos: cargalos en Configuración.</p>;

  const espacio = datos.espacios.find((e) => e.id === espacioId);
  const nombreGrupo = (id) => datos.grupos.find((g) => g.id === id)?.nombre || 'Grupo';
  const nombreServicio = (id) => datos.servicios.find((s) => s.id === id)?.nombre || '';
  const dentroDelAnio = (d) => d >= datos.anio.fecha_inicio && d <= datos.anio.fecha_fin;
  const nueva = (fecha, franja) => setEditando({ fecha, hora_inicio: franja?.hora_inicio || '', hora_fin: franja?.hora_fin || '', franja_id: franja?.id || null });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3"><CalendarDays className="w-8 h-8 text-primario-600" /> Agenda {datos.anio.anio}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Espacio" className={campo} value={espacioId} onChange={(e) => { setEspacioId(e.target.value); setEditando(null); }}>
            {datos.espacios.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
          <button aria-label="Semana anterior" onClick={() => setLunes(sumarDias(lunes, -7))} className={botonSecundario}><ChevronLeft className="w-4 h-4" /></button>
          <button onClick={() => setLunes(lunesDe(hoy))} className={botonSecundario}>Hoy</button>
          <button aria-label="Semana siguiente" onClick={() => setLunes(sumarDias(lunes, 7))} className={botonSecundario}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {datos.grupos.length === 0 && <p className="bg-yellow-50 border border-yellow-300 rounded-lg px-4 py-2 text-sm">Todavía no hay grupos en {datos.anio.anio}: cargalos en Grupos para poder reservar.</p>}

      {editando && (
        <FormUso key={editando.id || `${editando.fecha}${editando.hora_inicio}`} inicial={editando} datos={datos} espacio={espacio} onGuardar={guardar} onCancelar={() => setEditando(null)} toastError={toastError} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {dias.map((d) => {
          const delDia = usos.filter((x) => x.fecha === d);
          const habil = dentroDelAnio(d);
          return (
            <div key={d} className={`rounded-2xl p-3 space-y-2 min-h-[200px] ${d === hoy ? 'bg-primario-100 ring-2 ring-primario-400' : 'bg-white shadow'} ${habil ? '' : 'opacity-50'}`}>
              <h3 className="font-bold text-gray-800 text-center">{etiquetaDia(d)}</h3>
              {delDia.map((x) => {
                const ev = estadoVisible(x, hoy);
                return (
                  <button key={x.id} onClick={() => setEditando({ ...x, estadoVisible: ev })} className={`w-full text-left rounded-lg border px-2 py-1.5 text-sm ${ESTADOS[ev].clase}`}>
                    <p className="font-bold">{hhmm(x.hora_inicio)}–{hhmm(x.hora_fin)} · {nombreGrupo(x.grupo_id)}</p>
                    <p className="text-xs">{nombreServicio(x.servicio_id)}{ev === 'pendiente' ? ' · ¿se hizo?' : ''}</p>
                  </button>
                );
              })}
              {habil && datos.grupos.length > 0 && (
                <>
                  {franjasLibres(datos.franjas, delDia).map((f) => (
                    <button key={f.id} onClick={() => nueva(d, f)} className="w-full text-left rounded-lg border-2 border-dashed border-primario-200 hover:bg-primario-50 px-2 py-1 text-xs text-primario-800">
                      + {f.nombre} · {hhmm(f.hora_inicio)}–{hhmm(f.hora_fin)}
                    </button>
                  ))}
                  <button onClick={() => nueva(d, null)} className="w-full flex items-center justify-center gap-1 text-xs text-primario-700 hover:underline"><Plus className="w-3 h-3" /> otro horario</button>
                </>
              )}
              {!habil && <p className="text-xs text-center text-gray-500">Fuera del año lectivo</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
