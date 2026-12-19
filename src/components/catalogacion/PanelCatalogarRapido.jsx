import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookPlus, ClipboardList, Globe, Library, Loader2, PenLine, Plus, Search, Settings2, Sparkles } from 'lucide-react';
import { Campo, Input, Select } from '../ui';
import { ChipCdu } from './ChipCdu';
import { FichaClasificacion } from './FichaClasificacion';
import { CLASES_CDU, NIVELES, PROCEDENCIAS, TIPOS_MATERIAL, agregarEjemplares, signaturaSugerida } from '../../services/catalogo';
import { buscarObras } from '../../services/obras';
import { fetchBookCandidates } from '../../services/bookLookup';
import {
  SESION_VACIA, aCompletar, aplicarSugerencia, buscarEnMiBiblioteca, catalogar, combinarFicha, faltantes, sugerirClasificacion,
} from '../../services/catalogarRapido';

const ETIQUETA_ORIGEN = { sesion: 'de la sesión', sugerida: 'sugerida', compartida: 'de la ficha compartida', ficha: 'de la ficha' };

function Chips({ opciones, valores, onChange }) {
  const alternar = (v) => onChange(valores.includes(v) ? valores.filter((x) => x !== v) : [...valores, v]);
  return (
    <div className="flex flex-wrap gap-1">
      {opciones.map(([v, t]) => (
        <button
          key={v}
          type="button"
          aria-pressed={valores.includes(v)}
          onClick={() => alternar(v)}
          className={`px-2 py-0.5 rounded-full text-xs border ${valores.includes(v) ? 'bg-primario-600 text-white border-primario-600' : 'bg-white text-gray-700 border-gray-300'}`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

// Spec 011: un gesto por libro. Caja única → tu biblioteca, catálogo compartido, internet o a mano.
export function PanelCatalogarRapido({ bibliotecaId, libros, areas, materias, onReload, onEditar, toastSuccess, toastError }) {
  const claveSesion = `catalogar-sesion-${bibliotecaId}`;
  const [sesion, setSesion] = useState(() => {
    try { return { ...SESION_VACIA, ...JSON.parse(localStorage.getItem(claveSesion) || '{}') }; } catch { return SESION_VACIA; }
  });
  const [verSesion, setVerSesion] = useState(false);
  const [termino, setTermino] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState(null); // { propios, compartidos, internet }
  const [ficha, setFicha] = useState(null); // { form, origen, obraId, sugerencia }
  const [guardando, setGuardando] = useState(false);
  const [cargados, setCargados] = useState([]);
  const [verBandeja, setVerBandeja] = useState(false);
  const caja = useRef(null);

  useEffect(() => { localStorage.setItem(claveSesion, JSON.stringify(sesion)); }, [claveSesion, sesion]);
  const setS = (k) => (v) => setSesion((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));

  const reiniciar = () => {
    setTermino('');
    setResultados(null);
    setFicha(null);
    setTimeout(() => caja.current?.focus(), 0);
  };

  const buscarInternet = async (t = termino) => {
    try {
      return await fetchBookCandidates(t);
    } catch {
      return [];
    }
  };

  const buscar = async () => {
    const t = termino.trim();
    if (!t) return;
    setBuscando(true);
    setFicha(null);
    try {
      const propios = buscarEnMiBiblioteca(libros, t);
      const misObras = new Set(libros.map((l) => l.obra_id));
      const compartidos = (await buscarObras(t).catch(() => [])).filter((o) => !misObras.has(o.id));
      const internet = propios.length || compartidos.length ? null : await buscarInternet(t);
      setResultados({ propios, compartidos, internet });
    } finally {
      setBuscando(false);
    }
  };

  const pedirInternet = async () => {
    setBuscando(true);
    const internet = await buscarInternet();
    setResultados((r) => ({ ...r, internet }));
    setBuscando(false);
  };

  const sumarEjemplar = async (libro) => {
    const n = Math.max(1, parseInt(sesion.cantidad, 10) || 1);
    try {
      await agregarEjemplares(libro.id, n, sesion.procedencia);
      toastSuccess(`+${n} ejemplar${n > 1 ? 'es' : ''} de «${libro.titulo}».`);
      setCargados((c) => [{ titulo: libro.titulo, accion: `+${n} ejemplar` }, ...c]);
      onReload();
      reiniciar();
    } catch (err) {
      toastError(err.message);
    }
  };

  const abrirFicha = (datos, { obraId = null } = {}) => {
    const sugerencia = obraId ? null : sugerirClasificacion(datos, libros);
    const { ficha: form, origen } = combinarFicha(datos, { sesion, sugerencia, compartida: Boolean(obraId) });
    setFicha({ form, origen, obraId });
  };

  const setForm = (fn) => setFicha((f) => {
    const form = typeof fn === 'function' ? fn(f.form) : fn;
    return { ...f, form: { ...form, signatura: signaturaSugerida(form) } };
  });
  const campo = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const guardar = async (e) => {
    e?.preventDefault();
    if (!ficha?.form.titulo.trim()) return toastError('Falta el título.');
    setGuardando(true);
    try {
      await catalogar(ficha.form, { bibliotecaId, obraId: ficha.obraId });
      toastSuccess(`«${ficha.form.titulo}» catalogado.`);
      setCargados((c) => [{ titulo: ficha.form.titulo, accion: `nuevo · ${ficha.form.cantidad_total} ej.` }, ...c]);
      onReload();
      reiniciar();
    } catch (err) {
      toastError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  // R3: sugerencia viva, recalculada al escribir título o autor de una ficha nueva.
  const sugerenciaViva = useMemo(
    () => (ficha && !ficha.obraId ? sugerirClasificacion(ficha.form, libros) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ficha?.obraId, ficha?.form.titulo, ficha?.form.autor, libros],
  );
  const usarSugerencia = () => setForm((f) => aplicarSugerencia(f, sugerenciaViva));
  const nombreClase = (c) => CLASES_CDU.find((x) => x.codigo === c)?.nombre;
  const nombreNivel = (n) => NIVELES.find(([v]) => v === n)?.[1] || n;

  const pendientes = aCompletar(libros);
  const r = resultados;
  const nada = r && !r.propios.length && !r.compartidos.length && !(r.internet || []).length;

  return (
    <div className="space-y-4">
      {/* Sesión de carga (R2) */}
      <div className="bg-white rounded-2xl shadow p-4 border-l-8 border-secundario-400">
        <button type="button" onClick={() => setVerSesion((v) => !v)} className="w-full flex items-center justify-between text-left">
          <span className="font-bold text-gray-800 flex items-center gap-2"><Settings2 className="w-5 h-5" /> Sesión de carga</span>
          <span className="text-sm text-gray-600 truncate ml-2">
            {PROCEDENCIAS.find(([v]) => v === sesion.procedencia)?.[1]} · {sesion.cantidad} ej.
            {sesion.ubicacion && ` · ${sesion.ubicacion}`}
            {sesion.cdu_clase && ` · CDU ${sesion.cdu_clase}`}
            {sesion.niveles.length > 0 && ` · ${sesion.niveles.length} nivel(es)`}
            {sesion.areas.length > 0 && ` · ${sesion.areas.join(', ')}`}
          </span>
        </button>
        {verSesion && (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-gray-500">Se aplica a cada libro nuevo de esta tanda (por ejemplo, «Donación de manuales de 5.º»). Queda guardada en este navegador.</p>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-start">
              <Campo etiqueta="Procedencia" ayuda="Cómo llegaron: compra, donación…">
                <Select value={sesion.procedencia} onChange={setS('procedencia')} options={PROCEDENCIAS.filter(([v]) => v !== 'desconocida')} />
              </Campo>
              <Campo etiqueta="Ejemplares por libro" ayuda="Copias iguales de cada título.">
                <Input type="number" min="1" max="200" value={sesion.cantidad} onChange={setS('cantidad')} />
              </Campo>
              <Campo etiqueta="Ubicación" ayuda="Dónde se guardan: estante, mueble, aula.">
                <Input value={sesion.ubicacion} onChange={setS('ubicacion')} placeholder="Ej.: Estante 3" />
              </Campo>
              <Campo etiqueta="Clase CDU" ayuda="Solo si toda la tanda es del mismo tema.">
                <Select value={sesion.cdu_clase} onChange={setS('cdu_clase')} options={[['', 'Variada'], ...CLASES_CDU.map((c) => [c.codigo, `${c.codigo} · ${c.nombre}`])]} />
              </Campo>
              <Campo etiqueta="Tipo de material" ayuda="Ej.: toda la caja son manuales.">
                <Select value={sesion.tipo_material} onChange={setS('tipo_material')} options={[['', 'Variado'], ...TIPOS_MATERIAL]} />
              </Campo>
            </div>
            <div className="flex flex-wrap gap-4">
              <div><p className="text-xs font-semibold text-gray-600 mb-1">Niveles</p><Chips opciones={NIVELES} valores={sesion.niveles} onChange={setS('niveles')} /></div>
              {areas.length > 0 && (
                <div><p className="text-xs font-semibold text-gray-600 mb-1">Áreas</p><Chips opciones={areas.map((a) => [a, a])} valores={sesion.areas} onChange={setS('areas')} /></div>
              )}
            </div>
            <button type="button" onClick={() => setSesion(SESION_VACIA)} className="text-sm text-gray-600 underline">Empezar sesión nueva (vaciar)</button>
          </div>
        )}
      </div>

      {/* Caja única (R1) */}
      <div className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-primario-500 space-y-3">
        <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><BookPlus className="w-6 h-6 text-primario-600" /> Catalogar</h3>
        <div className="flex gap-2">
          <input
            ref={caja}
            autoFocus
            value={termino}
            onChange={(e) => setTermino(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), buscar())}
            placeholder="Escaneá o escribí ISBN, título o autor y Enter"
            aria-label="Buscar libro para catalogar"
            className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-primario-200 focus:border-primario-500"
          />
          <button type="button" onClick={buscar} disabled={buscando} className="px-4 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold flex items-center gap-1 disabled:opacity-60">
            {buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Buscar
          </button>
        </div>

        {r && !ficha && (
          <div className="space-y-3">
            {r.propios.length > 0 && (
              <Grupo icono={Library} titulo="Ya está en tu biblioteca">
                {r.propios.map((l) => (
                  <Fila key={l.id} titulo={l.titulo} detalle={`${l.autor || 'Sin autor'} · ${l.signatura || 's/signatura'} · stock ${l.cantidad_disponible ?? 0}/${l.cantidad_total ?? 0}`} clase={l.obras?.cdu_clase}>
                    <button type="button" onClick={() => sumarEjemplar(l)} className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold flex items-center gap-1">
                      <Plus className="w-4 h-4" /> {sesion.cantidad} ejemplar{sesion.cantidad > 1 ? 'es' : ''}
                    </button>
                  </Fila>
                ))}
              </Grupo>
            )}
            {r.compartidos.length > 0 && (
              <Grupo icono={Library} titulo="En el catálogo compartido (otras escuelas)">
                {r.compartidos.map((o) => (
                  <Fila key={o.id} titulo={o.titulo} detalle={`${o.autor || 'Sin autor'} · ${o.isbn || 'sin ISBN'}`} clase={o.cdu_clase}>
                    <button type="button" onClick={() => abrirFicha(o, { obraId: o.id })} className="px-3 py-1.5 rounded-lg bg-primario-600 hover:bg-primario-700 text-white text-sm font-semibold">Usar ficha</button>
                  </Fila>
                ))}
              </Grupo>
            )}
            {(r.internet || []).length > 0 && (
              <Grupo icono={Globe} titulo="Encontrado en internet">
                {r.internet.map((b, i) => (
                  <Fila key={`${b.titulo}-${i}`} titulo={b.titulo} detalle={`${b.autor || 'Sin autor'} · ${b.isbn || 'sin ISBN'}`}>
                    <button type="button" onClick={() => abrirFicha(b)} className="px-3 py-1.5 rounded-lg bg-primario-600 hover:bg-primario-700 text-white text-sm font-semibold">Usar datos</button>
                  </Fila>
                ))}
              </Grupo>
            )}
            {nada && <p className="text-sm text-gray-600">No apareció en ningún lado. Cargalo a mano: con título y autor alcanza.</p>}
            <div className="flex flex-wrap gap-3 text-sm">
              {r.internet === null && (
                <button type="button" onClick={pedirInternet} className="text-primario-700 underline flex items-center gap-1"><Globe className="w-4 h-4" /> Buscar también en internet</button>
              )}
              <button type="button" onClick={() => abrirFicha({ titulo: /^[\d\s-]+$/.test(termino) ? '' : termino, isbn: /^[\d\s-]+$/.test(termino) ? termino : '' })} className="text-primario-700 underline flex items-center gap-1">
                <PenLine className="w-4 h-4" /> Cargar a mano
              </button>
            </div>
          </div>
        )}

        {/* Confirmación (R4) */}
        {ficha && (
          <form onSubmit={guardar} className="space-y-3 border-t pt-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
              <Campo etiqueta="Título *" ayuda="Como figura en la portadilla (la hoja interior), no en la tapa." className="md:col-span-2">
                <Input value={ficha.form.titulo} onChange={campo('titulo')} disabled={Boolean(ficha.obraId)} required autoFocus={!ficha.obraId && !ficha.form.titulo} />
              </Campo>
              <Campo etiqueta="Autor" ayuda="Apellido, Nombre. Ej.: Hernández, José. Varios: separados por «;».">
                <Input value={ficha.form.autor} onChange={campo('autor')} disabled={Boolean(ficha.obraId)} placeholder="Apellido, Nombre" />
              </Campo>
              <Campo etiqueta="ISBN" ayuda="Número de 10 o 13 dígitos del dorso o la página legal. Si no tiene, vacío.">
                <Input value={ficha.form.isbn} onChange={campo('isbn')} disabled={Boolean(ficha.obraId)} />
              </Campo>
              <Campo etiqueta="Ubicación" ayuda="Dónde va en la biblioteca.">
                <Input value={ficha.form.ubicacion} onChange={campo('ubicacion')} placeholder="Ej.: Estante 3" />
              </Campo>
              <Campo etiqueta="Ejemplares" ayuda="Cuántas copias físicas entran ahora. Cada una recibe su número de inventario.">
                <Input type="number" min="1" max="200" value={ficha.form.cantidad_total} onChange={campo('cantidad_total')} />
              </Campo>
              <Campo etiqueta="Procedencia" ayuda="Cómo llegaron: compra, donación, Ministerio…">
                <Select value={ficha.form.procedencia} onChange={campo('procedencia')} options={PROCEDENCIAS.filter(([v]) => v !== 'desconocida')} />
              </Campo>
              <Campo etiqueta="Signatura (automática)" ayuda="Lo que va en la etiqueta del lomo: CDU + 3 letras del autor + inicial del título.">
                <p className="flex items-center gap-1 font-mono text-sm text-gray-700 h-12"><ChipCdu clase={ficha.form.cdu_clase} />{ficha.form.signatura || '—'}</p>
              </Campo>
            </div>
            {sugerenciaViva && (
              <div className="text-xs text-primario-800 bg-primario-50 rounded-lg px-3 py-2 flex flex-wrap items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  Sugerencia según {sugerenciaViva.basadoEn.length} libro(s) parecido(s) de tu biblioteca
                  («{sugerenciaViva.basadoEn.slice(0, 2).join('», «')}»{sugerenciaViva.basadoEn.length > 2 ? '…' : ''}):{' '}
                  <strong>
                    {[sugerenciaViva.cdu || `CDU ${sugerenciaViva.cdu_clase} ${nombreClase(sugerenciaViva.cdu_clase) || ''}`,
                      ...sugerenciaViva.niveles.map(nombreNivel), ...sugerenciaViva.areas].filter(Boolean).join(' · ')}
                  </strong>
                </span>
                <button type="button" onClick={usarSugerencia} className="px-2 py-0.5 rounded bg-primario-600 hover:bg-primario-700 text-white font-semibold">Usar</button>
              </div>
            )}
            {Object.keys(ficha.origen).length > 0 && (
              <p className="text-xs text-gray-500">
                {Object.entries(ficha.origen).map(([k, o]) => `${k.replace('_', ' ')}: ${ETIQUETA_ORIGEN[o]}`).join(' · ')}
              </p>
            )}
            <FichaClasificacion formData={ficha.form} setFormData={setForm} campo={campo} areas={areas} materias={materias} editable={!ficha.obraId} conSignatura={false} />
            <div className="flex gap-2">
              <button type="submit" disabled={guardando} className="px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold flex items-center gap-1 disabled:opacity-60">
                {guardando && <Loader2 className="w-4 h-4 animate-spin" />} Guardar (Enter)
              </button>
              <button type="button" onClick={() => setFicha(null)} className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold">Volver</button>
            </div>
          </form>
        )}

        {cargados.length > 0 && (
          <div className="border-t pt-3">
            <p className="text-sm font-semibold text-gray-700 mb-1">Cargados en esta tanda: {cargados.length}</p>
            <ul className="text-sm text-gray-600 space-y-0.5 max-h-40 overflow-y-auto">
              {cargados.map((c, i) => <li key={i}>✓ {c.titulo} <span className="text-gray-400">· {c.accion}</span></li>)}
            </ul>
          </div>
        )}
      </div>

      {/* Bandeja a completar (R5) */}
      <div className="bg-white rounded-2xl shadow p-4 border-l-8 border-acento-400">
        <button type="button" onClick={() => setVerBandeja((v) => !v)} className="w-full flex items-center justify-between">
          <span className="font-bold text-gray-800 flex items-center gap-2"><ClipboardList className="w-5 h-5" /> A completar</span>
          <span className={`text-sm font-semibold px-2 py-0.5 rounded-full ${pendientes.length ? 'bg-acento-100 text-acento-900' : 'bg-green-100 text-green-800'}`}>
            {pendientes.length ? `${pendientes.length} ficha(s)` : 'Todo completo'}
          </span>
        </button>
        {verBandeja && pendientes.length > 0 && (
          <ul className="mt-3 divide-y max-h-80 overflow-y-auto">
            {pendientes.map((l) => (
              <li key={l.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{l.titulo} <span className="text-gray-500">· falta {faltantes(l).join(', ')}</span></span>
                <button type="button" onClick={() => onEditar(l)} className="px-2 py-1 rounded bg-primario-100 hover:bg-primario-200 text-primario-900 text-xs font-semibold shrink-0">Completar</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Grupo({ icono: Icono, titulo, children }) {
  return (
    <div>
      <p className="text-sm font-semibold text-gray-700 flex items-center gap-1 mb-1"><Icono className="w-4 h-4" /> {titulo}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Fila({ titulo, detalle, clase, children }) {
  return (
    <div className="flex items-center justify-between gap-2 bg-primario-50 border border-primario-100 rounded-lg px-3 py-2">
      <div className="min-w-0">
        <p className="font-semibold text-primario-900 truncate flex items-center gap-1">{clase && <ChipCdu clase={clase} />}{titulo}</p>
        <p className="text-xs text-primario-700 truncate">{detalle}</p>
      </div>
      {children}
    </div>
  );
}
