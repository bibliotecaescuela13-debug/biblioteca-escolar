import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Film, Gamepad2, Globe, Headphones, Library, Lock, Mic, Music, Search, Video } from 'lucide-react';
import { abrirRecurso, cargarRecursosPublicos, etiquetaFormato, unirCatalogo } from '../services/digitales';
import { CLASES_CDU, GENEROS, NIVELES, TIPOS_MATERIAL, filtrarCatalogo } from '../services/catalogo';
import { ChipCdu } from '../components/catalogacion/ChipCdu';

const FILTROS_VACIOS = { nivel: '', area: '', genero: '', tipo: '', clase: '', soporte: '' };
const ICONOS = { libro_digital: BookOpen, audiolibro: Headphones, pelicula: Film, video: Video, musica: Music, podcast: Mic, sitio: Globe, juego: Gamepad2 };

// Recursos digitales de una ficha (R24): el socio los abre; el resto ve el candado, nunca la URL.
function RecursosDigitales({ recursos, accesoDigital, conSesion, onLogin, toastError }) {
  return (
    <div className="mt-3 space-y-2">
      {recursos.map((r) => {
        const Icono = ICONOS[r.formato] || Globe;
        return (
          <div key={r.id} className="flex items-center gap-2 text-sm bg-primario-50 rounded-lg px-2 py-1.5">
            <Icono className="w-4 h-4 text-primario-700 shrink-0" aria-hidden />
            <span className="flex-1">{etiquetaFormato(r.formato)}{r.descripcion ? ` · ${r.descripcion}` : ''}</span>
            {accesoDigital ? (
              <button type="button" onClick={() => abrirRecurso(r.id).catch((err) => toastError(err.message))} className="px-2 py-1 rounded-md bg-primario-600 hover:bg-primario-700 text-white font-semibold text-xs">
                Abrir
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-gray-600" title="Contenido para socios">
                <Lock className="w-3.5 h-3.5" />
                {conSesion ? 'Solo socios' : <button type="button" onClick={onLogin} className="underline">Socios: iniciá sesión</button>}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
const selectFiltro = 'border-2 border-primario-200 rounded-xl py-2 px-3 text-sm bg-white focus:border-primario-500';

export function ModuloOPAC({ libros, biblioteca, accesoDigital = false, conSesion = false, onLogin, toastError = () => {} }) {
  // Spec 013: el portal de la red abre el OPAC con ?buscar=título.
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('buscar') || '');
  const [digitales, setDigitales] = useState([]);

  // Recursos digitales (fase D). Si la base todavía no los tiene, el OPAC sigue con lo físico.
  useEffect(() => {
    let vigente = true;
    cargarRecursosPublicos(biblioteca.id)
      .then((r) => vigente && setDigitales(r))
      .catch(() => vigente && setDigitales([]));
    return () => { vigente = false; };
  }, [biblioteca.id]);
  const catalogo = useMemo(() => unirCatalogo(libros, digitales), [libros, digitales]);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const filtro = (clave) => (e) => setFiltros((f) => ({ ...f, [clave]: e.target.value }));

  // Áreas presentes en el catálogo (el OPAC es público: no lee areas_catalogo).
  const areas = useMemo(() => [...new Set(catalogo.flatMap((l) => l.obras?.areas || []))].sort(), [catalogo]);
  const filtered = useMemo(() => filtrarCatalogo(catalogo, { texto: query, ...filtros }), [catalogo, query, filtros]);
  const hayFiltros = Object.values(filtros).some(Boolean);

  // Recursos propios de cada biblioteca (bibliotecas.recursos, spec 006).
  const recursos = biblioteca.recursos || [];

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-primario-500">
        <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3 mb-2">
          <Library className="w-8 h-8 text-primario-600" />
          OPAC — {biblioteca.nombre}
        </h2>
        <p className="text-gray-600 mb-4">{[biblioteca.escuela, biblioteca.localidad].filter(Boolean).join(' · ')}</p>
        <div className="relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, autor, ISBN o materia"
            className="w-full border-2 border-primario-200 rounded-xl py-2.5 pl-10 pr-4 focus:border-primario-500 focus:ring-2 focus:ring-primario-200"
          />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <select aria-label="Nivel" value={filtros.nivel} onChange={filtro('nivel')} className={selectFiltro}>
            <option value="">Todos los niveles</option>
            {NIVELES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          {areas.length > 0 && (
            <select aria-label="Área" value={filtros.area} onChange={filtro('area')} className={selectFiltro}>
              <option value="">Todas las áreas</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
          <select aria-label="Clase" value={filtros.clase} onChange={filtro('clase')} className={selectFiltro}>
            <option value="">Todas las clases</option>
            {CLASES_CDU.map((c) => <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.nombre}</option>)}
          </select>
          <select aria-label="Género" value={filtros.genero} onChange={filtro('genero')} className={selectFiltro}>
            <option value="">Todos los géneros</option>
            {GENEROS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <select aria-label="Tipo" value={filtros.tipo} onChange={filtro('tipo')} className={selectFiltro}>
            <option value="">Todo tipo de material</option>
            {TIPOS_MATERIAL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          {digitales.length > 0 && (
            <select aria-label="Soporte" value={filtros.soporte} onChange={filtro('soporte')} className={selectFiltro}>
              <option value="">Físico y digital</option>
              <option value="fisico">En la biblioteca</option>
              <option value="digital">Digital (socios)</option>
            </select>
          )}
          {hayFiltros && (
            <button type="button" onClick={() => setFiltros(FILTROS_VACIOS)} className="text-sm underline text-primario-700">Limpiar filtros</button>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-2">{filtered.length} de {catalogo.length} títulos</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((l) => {
          const disponible = (l.cantidad_disponible ?? 0) > 0;
          return (
            <article key={l.id} className="bg-white rounded-xl shadow-lg p-5 border-l-4 border-secundario-500 hover:shadow-xl transition-all">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-lg text-gray-800">{l.titulo}</h3>
                <ChipCdu clase={l.obras?.cdu_clase} />
              </div>
              <p className="text-gray-600">{l.autor || 'Autor no especificado'}</p>
              <div className="mt-3 text-sm text-gray-600 space-y-1">
                <p><span className="font-semibold">ISBN:</span> {l.isbn || '—'}</p>
                <p><span className="font-semibold">Categoría:</span> {l.categoria || '—'}</p>
                {l.fisico !== false && <p><span className="font-semibold">Ubicación:</span> {[l.signatura, l.ubicacion].filter(Boolean).join(' · ') || '—'}</p>}
              </div>
              {l.fisico !== false ? (
                <span className={`mt-4 inline-flex px-3 py-1 rounded-full text-xs font-semibold ${disponible ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {disponible ? 'Disponible' : 'Prestado'}
                </span>
              ) : (
                <span className="mt-4 inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-primario-100 text-primario-800">Solo digital</span>
              )}
              {l.recursos?.length > 0 && (
                <RecursosDigitales recursos={l.recursos} accesoDigital={accesoDigital} conSesion={conSesion} onLogin={onLogin} toastError={toastError} />
              )}
            </article>
          );
        })}
      </div>

      {recursos.length > 0 && (
      <section className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-secundario-500">
        <h3 className="text-2xl font-bold text-gray-800 mb-4">Recursos y herramientas</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recursos.map((item) => (
            <article key={item.url} className="rounded-xl border border-primario-200 bg-gradient-to-br from-primario-50 to-secundario-100 p-5 shadow hover:shadow-lg transition-all">
              <div className="text-3xl mb-2">{item.icono}</div>
              <h4 className="font-bold text-primario-900 text-lg">{item.titulo}</h4>
              <p className="text-sm text-primario-800 mt-2 min-h-[72px]">{item.descripcion}</p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex mt-4 bg-gradient-to-r from-primario-600 to-secundario-600 text-white font-semibold px-4 py-2 rounded-lg"
              >
                Abrir recurso
              </a>
            </article>
          ))}
        </div>
      </section>
      )}
    </section>
  );
}
