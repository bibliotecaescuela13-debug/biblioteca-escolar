import React, { useMemo, useState } from 'react';
import { FileUp, Info, Loader2, Upload } from 'lucide-react';
import { Campo, Input, Select } from '../ui';
import { CLASES_CDU, NIVELES } from '../../services/catalogo';
import { FORMATOS, crearObra, crearRecurso, etiquetaFormato, parseLoteDigital } from '../../services/digitales';

const PLANTILLA = 'Título\tURL\nMartín Fierro (audiolibro)\thttps://drive.google.com/file/d/XXXX/view\nCanciones para jugar\thttps://www.youtube.com/watch?v=XXXX\n';

function Chips({ opciones, valores, onChange }) {
  const alternar = (v) => onChange(valores.includes(v) ? valores.filter((x) => x !== v) : [...valores, v]);
  return (
    <div className="flex flex-wrap gap-1">
      {opciones.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={valores.includes(v)} onClick={() => alternar(v)}
          className={`px-2 py-0.5 rounded-full text-xs border ${valores.includes(v) ? 'bg-primario-600 text-white border-primario-600' : 'bg-white text-gray-700 border-gray-300'}`}>
          {t}
        </button>
      ))}
    </div>
  );
}

// Spec 012: carga de recursos digitales en lote. Mínimo por línea: título (etiqueta) + URL.
// Lo común a todo el lote (formato, clasificación, fuente, licencia) se elige una vez.
export function PanelLoteDigitales({ bibliotecaId, areas, existentes, onListo, onCerrar, toastSuccess, toastError }) {
  const [texto, setTexto] = useState('');
  const [comun, setComun] = useState({ formato: '', cdu_clase: '', niveles: [], areas: [], fuente: '', licencia: '' });
  const [progreso, setProgreso] = useState(null); // { hechos, total }
  const set = (k) => (v) => setComun((c) => ({ ...c, [k]: v?.target ? v.target.value : v }));

  const titulosExistentes = useMemo(
    () => new Set(existentes.map((r) => (r.obras?.titulo || '').trim().toLowerCase())),
    [existentes],
  );
  const filas = useMemo(() => parseLoteDigital(texto, { formato: comun.formato }), [texto, comun.formato]);
  const validas = filas.filter((f) => !f.error);

  const leerArchivo = async (e) => {
    const archivo = e.target.files?.[0];
    if (archivo) setTexto(await archivo.text());
    e.target.value = '';
  };

  const descargarPlantilla = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`\uFEFF${PLANTILLA}`], { type: 'text/tab-separated-values;charset=utf-8' }));
    a.download = 'plantilla-recursos-digitales.tsv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cargar = async () => {
    if (!validas.length) return toastError('No hay líneas válidas para cargar.');
    setProgreso({ hechos: 0, total: validas.length });
    const fallidas = [];
    for (const f of validas) {
      try {
        const obraId = await crearObra({
          titulo: f.titulo, tipo_material: 'otro',
          cdu_clase: comun.cdu_clase || null, niveles: comun.niveles, areas: comun.areas,
        });
        await crearRecurso({
          obra_id: obraId, url: f.url, formato: f.formato,
          fuente: comun.fuente || null, licencia: comun.licencia || null,
        }, bibliotecaId);
      } catch (err) {
        fallidas.push(`línea ${f.linea}: ${err.message}`);
      }
      setProgreso((p) => ({ ...p, hechos: p.hechos + 1 }));
    }
    setProgreso(null);
    const ok = validas.length - fallidas.length;
    if (ok) toastSuccess(`${ok} recurso(s) digital(es) cargado(s).`);
    if (fallidas.length) toastError(`No se cargaron ${fallidas.length}: ${fallidas.slice(0, 3).join(' · ')}`);
    if (!fallidas.length) setTexto('');
    onListo();
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-secundario-500">
      <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Upload className="w-5 h-5" /> Cargar en lote</h3>
      <div className="flex gap-2 bg-secundario-50 rounded-lg px-3 py-2 text-sm text-gray-700">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>
          Una línea por recurso: <strong>título y URL</strong>. Podés pegar dos columnas copiadas de una planilla (Excel o Google Sheets),
          o escribir «Título; https://…». La URL tiene que empezar con <code>https://</code>. Después podés completar cada ficha.
        </p>
      </div>

      <Campo etiqueta="Recursos (título + URL por línea)" ayuda={`${filas.length} línea(s) · ${validas.length} lista(s) para cargar`}>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={8}
          placeholder={'Martín Fierro (audiolibro)\thttps://drive.google.com/…\nCanciones para jugar; https://www.youtube.com/…'}
          className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl font-mono text-sm focus:ring-2 focus:ring-primario-200 focus:border-primario-500"
        />
      </Campo>
      <div className="flex flex-wrap gap-3 text-sm">
        <label className="inline-flex items-center gap-1 text-primario-700 underline cursor-pointer">
          <FileUp className="w-4 h-4" /> Abrir archivo .csv / .tsv / .txt
          <input type="file" accept=".csv,.tsv,.txt,text/plain,text/csv" onChange={leerArchivo} className="hidden" />
        </label>
        <button type="button" onClick={descargarPlantilla} className="text-primario-700 underline">Descargar plantilla</button>
      </div>

      <fieldset className="border-2 border-primario-100 rounded-xl p-4 space-y-3">
        <legend className="px-2 font-bold text-gray-700">Común a todo el lote (opcional)</legend>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
          <Campo etiqueta="Formato" ayuda="«Según la URL»: YouTube → video, Spotify → música/podcast, PDF → libro digital.">
            <Select value={comun.formato} onChange={set('formato')} options={[['', 'Según la URL'], ...FORMATOS]} />
          </Campo>
          <Campo etiqueta="Clase CDU" ayuda="Solo si todo el lote es del mismo tema.">
            <Select value={comun.cdu_clase} onChange={set('cdu_clase')} options={[['', 'Variada'], ...CLASES_CDU.map((c) => [c.codigo, `${c.codigo} · ${c.nombre}`])]} />
          </Campo>
          <Campo etiqueta="Fuente" ayuda="De dónde salen: Educ.ar, archivo propio…">
            <Input value={comun.fuente} onChange={set('fuente')} placeholder="Ej.: Educ.ar" />
          </Campo>
          <Campo etiqueta="Licencia" ayuda="Dominio público, CC BY, permiso de uso…">
            <Input value={comun.licencia} onChange={set('licencia')} placeholder="Ej.: CC BY" />
          </Campo>
        </div>
        <div className="flex flex-wrap gap-4">
          <div><p className="text-xs font-semibold text-gray-600 mb-1">Niveles</p><Chips opciones={NIVELES} valores={comun.niveles} onChange={set('niveles')} /></div>
          {areas.length > 0 && <div><p className="text-xs font-semibold text-gray-600 mb-1">Áreas</p><Chips opciones={areas.map((a) => [a, a])} valores={comun.areas} onChange={set('areas')} /></div>}
        </div>
      </fieldset>

      {filas.length > 0 && (
        <div className="overflow-x-auto max-h-72 overflow-y-auto border rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0">
              <tr>{['Línea', 'Título', 'Formato', 'URL', 'Estado'].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const repetido = !f.error && titulosExistentes.has(f.titulo.toLowerCase());
                return (
                  <tr key={f.linea} className={`border-t ${f.error ? 'bg-red-50' : ''}`}>
                    <td className="px-3 py-1.5 text-gray-500">{f.linea}</td>
                    <td className="px-3 py-1.5">{f.titulo || '—'}</td>
                    <td className="px-3 py-1.5">{f.url ? etiquetaFormato(f.formato) : '—'}</td>
                    <td className="px-3 py-1.5 max-w-[16rem] truncate text-gray-500" title={f.url}>{f.url || '—'}</td>
                    <td className="px-3 py-1.5">
                      {f.error
                        ? <span className="text-red-700 font-semibold">{f.error}</span>
                        : repetido
                          ? <span className="text-acento-800">Ya hay uno con ese título (se carga igual)</span>
                          : <span className="text-green-700">OK</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={cargar} disabled={!validas.length || Boolean(progreso)}
          className="px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold flex items-center gap-1 disabled:opacity-60">
          {progreso ? <><Loader2 className="w-4 h-4 animate-spin" /> Cargando {progreso.hechos}/{progreso.total}…</> : `Cargar ${validas.length} recurso(s)`}
        </button>
        <button type="button" onClick={onCerrar} className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold">Cerrar</button>
      </div>
    </div>
  );
}
