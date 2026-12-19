import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Info, Plus, Upload } from 'lucide-react';
import { FormGrid, Input, Select, SubmitButton } from '../ui';
import { BuscadorObras } from './BuscadorObras';
import { FichaClasificacion } from './FichaClasificacion';
import { PanelLoteDigitales } from './PanelLoteDigitales';
import { LIBRO_VACIO, filaObra, formLibro } from '../../services/formularios';
import { actualizarObra, puedeEditarObra } from '../../services/obras';
import { hoyIso } from '../../lib/fechas';
import {
  FORMATOS, actualizarRecurso, cargarRecursosAdmin, crearObra, crearRecurso, esUrlSegura, etiquetaFormato, probarRecurso, urlRecurso,
} from '../../services/digitales';

const VACIO = { ...LIBRO_VACIO, url: '', formato: 'libro_digital', descripcion: '', fuente: '', licencia: '' };
const ESTADO = {
  ok: ['Enlace OK', 'bg-green-100 text-green-700'],
  roto: ['Roto', 'bg-red-100 text-red-700'],
  sin_revisar: ['Sin revisar', 'bg-gray-100 text-gray-700'],
};

// Recursos digitales de la biblioteca (spec 008 R21–R28). La URL solo se ve al cargarla o al cambiarla.
export function PanelDigitales({ bibliotecaId, areas, materias, toastSuccess, toastError, confirmAction }) {
  const [recursos, setRecursos] = useState([]);
  const [form, setForm] = useState(VACIO);
  const [abierto, setAbierto] = useState(false);
  const [lote, setLote] = useState(false);
  const [obraId, setObraId] = useState(null);
  const [editable, setEditable] = useState(true);
  const [soloRotos, setSoloRotos] = useState(false);
  const [cambiandoUrl, setCambiandoUrl] = useState({}); // id → url en edición
  const campo = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const cargar = useCallback(async () => {
    try {
      setRecursos(await cargarRecursosAdmin(bibliotecaId));
    } catch (err) {
      toastError(`No se cargaron los recursos digitales: ${err.message}`);
    }
  }, [bibliotecaId, toastError]);
  useEffect(() => { cargar(); }, [cargar]);

  const hecho = async (accion, mensaje) => {
    try {
      await accion();
      if (mensaje) toastSuccess(mensaje);
      await cargar();
      return true;
    } catch (err) {
      toastError(err.message);
      return false;
    }
  };

  const elegirObra = (datos, idObra) => {
    setObraId(idObra);
    setEditable(!idObra);
    setForm((f) => ({ ...f, ...formLibro({ ...datos, obras: idObra ? datos : {} }), url: f.url, formato: f.formato, descripcion: f.descripcion, fuente: f.fuente, licencia: f.licencia }));
  };

  const cerrar = () => {
    setForm(VACIO);
    setObraId(null);
    setEditable(true);
    setAbierto(false);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!esUrlSegura(form.url)) return toastError('La URL tiene que empezar con https:// y no llevar espacios.');
    const ok = await hecho(async () => {
      let id = obraId;
      if (!id) {
        id = await crearObra(filaObra(form));
      } else if (await puedeEditarObra(id).catch(() => false)) {
        await actualizarObra(id, filaObra(form));
      }
      await crearRecurso({
        obra_id: id, url: form.url, formato: form.formato,
        descripcion: form.descripcion || null, fuente: form.fuente || null, licencia: form.licencia || null,
      }, bibliotecaId);
    }, 'Recurso digital cargado.');
    if (ok) cerrar();
  };

  const editarUrl = async (r) => {
    try {
      setCambiandoUrl((c) => ({ ...c, [r.id]: '' }));
      const url = await urlRecurso(r.id);
      setCambiandoUrl((c) => ({ ...c, [r.id]: url }));
    } catch (err) {
      toastError(err.message);
    }
  };

  const guardarUrl = async (r) => {
    const url = (cambiandoUrl[r.id] || '').trim();
    if (!esUrlSegura(url)) return toastError('La URL tiene que empezar con https://');
    if (await hecho(() => actualizarRecurso(r.id, { url, estado_enlace: 'sin_revisar' }), 'URL actualizada.')) {
      setCambiandoUrl(({ [r.id]: _, ...resto }) => resto);
    }
  };

  const desactivar = async (r) => {
    const ok = await confirmAction({
      title: r.activo ? 'Desactivar recurso' : 'Reactivar recurso',
      text: r.activo ? 'Deja de verse en el catálogo. Se puede reactivar.' : 'Vuelve a verse en el catálogo para socios.',
      confirmText: r.activo ? 'Desactivar' : 'Reactivar',
    });
    if (ok) hecho(() => actualizarRecurso(r.id, { activo: !r.activo }), r.activo ? 'Recurso desactivado.' : 'Recurso reactivado.');
  };

  const visibles = soloRotos ? recursos.filter((r) => r.estado_enlace === 'roto') : recursos;
  const rotos = recursos.filter((r) => r.estado_enlace === 'roto').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => (abierto ? cerrar() : setAbierto(true))} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">
          <Plus className="w-4 h-4" /> {abierto ? 'Cancelar' : 'Cargar recurso digital'}
        </button>
        <button type="button" onClick={() => { cerrar(); setLote((v) => !v); }} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold">
          <Upload className="w-4 h-4" /> {lote ? 'Cerrar lote' : 'Cargar en lote'}
        </button>
        <label className="text-sm flex items-center gap-2">
          <input type="checkbox" checked={soloRotos} onChange={(e) => setSoloRotos(e.target.checked)} />
          Solo enlaces rotos ({rotos})
        </label>
      </div>

      {lote && (
        <PanelLoteDigitales
          bibliotecaId={bibliotecaId}
          areas={areas}
          existentes={recursos}
          onListo={cargar}
          onCerrar={() => setLote(false)}
          toastSuccess={toastSuccess}
          toastError={toastError}
        />
      )}
      {abierto && (
        <div className="space-y-4">
          <BuscadorObras onElegir={elegirObra} toastError={toastError} />
          <form onSubmit={guardar} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
            <div className="flex gap-2 bg-primario-50 border border-primario-200 rounded-lg px-3 py-2 text-sm text-primario-900">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                Solo material legal: sitios oficiales, dominio público, Creative Commons o con permiso de uso. El archivo queda en tu
                almacenamiento (por ejemplo, Google Drive): compartilo <strong>solo con las cuentas de los socios o con un Grupo de Google</strong>,
                nunca con &quot;cualquiera con el enlace&quot;. La URL no aparece en el catálogo: solo la recibe un socio al tocar Abrir.
              </p>
            </div>
            <FormGrid>
              <Input value={form.titulo} onChange={campo('titulo')} disabled={!editable} placeholder="Título de la obra" required />
              <Input value={form.autor} onChange={campo('autor')} disabled={!editable} placeholder="Autor" />
              <Input value={form.url} onChange={campo('url')} placeholder="https://…" type="url" required className="md:col-span-2" />
              <Select value={form.formato} onChange={campo('formato')} options={FORMATOS} />
              <Input value={form.descripcion} onChange={campo('descripcion')} placeholder="Descripción (ej. doblada, 2.ª parte)" />
              <Input value={form.fuente} onChange={campo('fuente')} placeholder="Fuente (ej. Educ.ar, archivo propio)" />
              <Input value={form.licencia} onChange={campo('licencia')} placeholder="Licencia (ej. CC BY, dominio público)" />
            </FormGrid>
            <FichaClasificacion formData={form} setFormData={setForm} campo={campo} areas={areas} materias={materias} editable={editable} conSignatura={false} />
            <SubmitButton>Guardar recurso</SubmitButton>
          </form>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-primario-700 text-white">
            <tr>{['Obra', 'Formato', 'Enlace', 'Aperturas', 'Acciones'].map((h) => <th key={h} className="px-4 py-3 text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {visibles.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">{soloRotos ? 'No hay enlaces rotos.' : 'Todavía no hay recursos digitales.'}</td></tr>
            )}
            {visibles.map((r) => {
              const [texto, clase] = ESTADO[r.estado_enlace] || ESTADO.sin_revisar;
              return (
                <tr key={r.id} className={`border-b ${r.activo ? '' : 'text-gray-400'}`}>
                  <td className="px-4 py-2">
                    <span className="font-semibold">{r.obras?.titulo}</span>{r.descripcion ? ` · ${r.descripcion}` : ''}
                    {!r.activo && <span className="ml-2 text-xs">(desactivado)</span>}
                    {r.id in cambiandoUrl && (
                      <span className="flex gap-1 mt-1">
                        <input value={cambiandoUrl[r.id]} onChange={(e) => setCambiandoUrl((c) => ({ ...c, [r.id]: e.target.value }))} className="flex-1 border rounded px-2 py-1" aria-label="Nueva URL" />
                        <button type="button" onClick={() => guardarUrl(r)} className="px-2 py-1 rounded bg-primario-600 text-white text-xs font-semibold">Guardar</button>
                        <button type="button" onClick={() => setCambiandoUrl(({ [r.id]: _, ...resto }) => resto)} className="px-2 py-1 rounded bg-gray-100 text-xs">Cancelar</button>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">{etiquetaFormato(r.formato)}</td>
                  <td className="px-4 py-2"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${clase}`}>{texto}</span></td>
                  <td className="px-4 py-2">{r.aperturas}</td>
                  <td className="px-4 py-2">
                    <span className="flex flex-wrap gap-1">
                      <button type="button" onClick={() => probarRecurso(r.id).catch((err) => toastError(err.message))} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-primario-100 hover:bg-primario-200 text-primario-900 text-xs font-semibold">
                        <ExternalLink className="w-3 h-3" /> Probar
                      </button>
                      <button type="button" onClick={() => hecho(() => actualizarRecurso(r.id, { estado_enlace: 'ok', revisado_en: hoyIso() }), 'Marcado como OK.')} className="px-2 py-1 rounded bg-green-100 hover:bg-green-200 text-green-800 text-xs font-semibold">OK</button>
                      <button type="button" onClick={() => hecho(() => actualizarRecurso(r.id, { estado_enlace: 'roto', revisado_en: hoyIso() }), 'Marcado como roto.')} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold">Roto</button>
                      <button type="button" onClick={() => editarUrl(r)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs font-semibold">Cambiar URL</button>
                      <button type="button" onClick={() => desactivar(r)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs font-semibold">{r.activo ? 'Desactivar' : 'Reactivar'}</button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
