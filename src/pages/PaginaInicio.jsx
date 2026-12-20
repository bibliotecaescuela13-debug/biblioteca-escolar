import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Library, Loader2, MapPin, Search } from 'lucide-react';
import { listarBibliotecas } from '../services/biblioteca';
import {
  agruparPorLocalidad, buscarEnLaRed, cargarRed, contarLibrosDeLaRed, filtrarBibliotecas, localidades, miBiblioteca,
} from '../services/red';
import { rutaBiblioteca } from '../lib/rutas';
import { LoadingScreen } from '../components/layout';

// Portal de la Red de Bibliotecas Escolares (spec 013). Primero, elegir la propia biblioteca;
// después, si hace falta, buscar un libro en toda la red. Ya no redirige solo (R2).
export function PaginaInicio({ navegar }) {
  const [bibliotecas, setBibliotecas] = useState(null);
  const [red, setRed] = useState(null);
  const [totalLibros, setTotalLibros] = useState(null);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('');
  const [localidad, setLocalidad] = useState('');
  const [termino, setTermino] = useState('');
  const [resultados, setResultados] = useState(null);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.tema = 'calido';
    Promise.all([listarBibliotecas(), cargarRed()])
      .then(([lista, datosRed]) => {
        setBibliotecas(lista.filter((b) => b.slug));
        setRed(datosRed);
        document.title = datosRed.nombre;
      })
      .catch((e) => setError(e.message));
    contarLibrosDeLaRed().then(setTotalLibros).catch(() => {});
  }, []);

  const ir = (ruta) => (e) => {
    e.preventDefault();
    navegar(ruta);
  };

  const buscar = async (e) => {
    e.preventDefault();
    if (termino.trim().length < 2) return;
    setBuscando(true);
    try {
      setResultados(await buscarEnLaRed(termino));
    } catch {
      setResultados([]);
    } finally {
      setBuscando(false);
    }
  };

  if (error) return <div className="p-8 text-red-700">No se pudo cargar la lista de bibliotecas: {error}</div>;
  if (!bibliotecas || !red) return <LoadingScreen nombre="Red de Bibliotecas Escolares" />;

  const mia = bibliotecas.find((b) => b.slug === miBiblioteca());
  const locs = localidades(bibliotecas);
  const grupos = agruparPorLocalidad(filtrarBibliotecas(bibliotecas, filtro, localidad));
  const rutaFicha = (slug, titulo) => `${rutaBiblioteca(slug)}?buscar=${encodeURIComponent(titulo)}`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-primario-50 via-secundario-50 to-acento-50 flex flex-col">
      <header className="bg-gradient-to-r from-primario-800 via-secundario-800 to-acento-800 text-white">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-3">
            <BookOpen className="w-9 h-9 shrink-0" /> {red.nombre}
          </h1>
          {red.presentacion && <p className="text-lg text-primario-100 max-w-3xl">{red.presentacion}</p>}
          <p className="text-sm text-primario-100">
            {bibliotecas.length} biblioteca{bibliotecas.length === 1 ? '' : 's'}
            {locs.length > 0 && ` en ${locs.length} localidad${locs.length === 1 ? '' : 'es'}`}
            {totalLibros ? ` · ${totalLibros.toLocaleString('es-AR')} libros en los catálogos` : ''}
          </p>
          {mia && (
            <a href={rutaBiblioteca(mia.slug)} onClick={ir(rutaBiblioteca(mia.slug))}
              className="inline-flex items-center gap-2 mt-2 bg-white text-primario-900 font-bold px-5 py-3 rounded-xl shadow hover:shadow-lg">
              Ir a mi biblioteca: {mia.nombre} <ArrowRight className="w-5 h-5" />
            </a>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-10">
        {/* R1: elegí tu biblioteca */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Library className="w-6 h-6 text-primario-600" /> Elegí tu biblioteca</h2>
          {bibliotecas.length > 3 && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                placeholder="Buscá tu escuela o localidad"
                aria-label="Buscar biblioteca"
                className="flex-1 min-w-0 px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-primario-200 focus:border-primario-500"
              />
              {locs.length > 1 && (
                <select value={localidad} onChange={(e) => setLocalidad(e.target.value)} aria-label="Localidad"
                  className="px-4 py-3 border-2 border-gray-300 rounded-xl bg-white">
                  <option value="">Todas las localidades</option>
                  {locs.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              )}
            </div>
          )}
          {bibliotecas.length === 0 && <p className="text-gray-600">Todavía no hay bibliotecas activas.</p>}
          {grupos.length === 0 && bibliotecas.length > 0 && <p className="text-gray-600">Ninguna biblioteca coincide con la búsqueda.</p>}
          {grupos.map((g) => (
            <div key={g.localidad} className="space-y-2">
              {(grupos.length > 1 || locs.length > 1) && (
                <h3 className="font-semibold text-gray-700 flex items-center gap-1"><MapPin className="w-4 h-4" /> {g.localidad}</h3>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {g.bibliotecas.map((b) => (
                  <a key={b.slug} href={rutaBiblioteca(b.slug)} onClick={ir(rutaBiblioteca(b.slug))}
                    className="bg-white rounded-2xl shadow p-5 hover:shadow-xl border-l-4 border-primario-500 flex gap-3 items-start transition-all">
                    {b.logo_url
                      ? <img src={b.logo_url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                      : <span className="w-12 h-12 rounded-lg bg-primario-100 text-primario-700 flex items-center justify-center shrink-0"><BookOpen className="w-6 h-6" /></span>}
                    <span className="min-w-0">
                      <span className="block font-bold text-lg text-primario-900">{b.nombre}</span>
                      {b.escuela && <span className="block text-sm text-gray-700">{b.escuela}</span>}
                      {(b.direccion || b.localidad) && (
                        <span className="block text-xs text-gray-500">{[b.direccion, b.localidad].filter(Boolean).join(', ')}</span>
                      )}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* R3: buscar en toda la red */}
        {bibliotecas.length > 1 && (
          <section className="bg-white rounded-2xl shadow p-6 space-y-3">
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Search className="w-5 h-5 text-secundario-600" /> ¿Buscás un libro en toda la red?</h2>
            <p className="text-sm text-gray-600">Te decimos qué bibliotecas lo tienen y si hay ejemplares disponibles.</p>
            <form onSubmit={buscar} className="flex gap-2">
              <input value={termino} onChange={(e) => setTermino(e.target.value)} placeholder="Título o autor"
                aria-label="Buscar libro en la red"
                className="flex-1 min-w-0 px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-primario-200 focus:border-primario-500" />
              <button type="submit" disabled={buscando}
                className="px-4 shrink-0 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold flex items-center gap-1 disabled:opacity-60">
                {buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Buscar
              </button>
            </form>
            {resultados && resultados.length === 0 && <p className="text-sm text-gray-600">No se encontró en ninguna biblioteca de la red.</p>}
            {resultados && resultados.length > 0 && (
              <ul className="divide-y">
                {resultados.map((r) => (
                  <li key={r.clave} className="py-3 flex gap-3">
                    {r.portada_url && <img src={r.portada_url} alt="" className="w-10 h-14 object-cover rounded shrink-0" />}
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-gray-900">{r.titulo} <span className="font-normal text-gray-600">{r.autor ? `· ${r.autor}` : ''}</span></p>
                      <div className="flex flex-wrap gap-2">
                        {r.en.map((x) => (
                          <a key={x.slug} href={rutaFicha(x.slug, r.titulo)} onClick={ir(rutaFicha(x.slug, r.titulo))}
                            className={`text-xs px-2 py-1 rounded-full border font-semibold ${x.disponibles > 0 ? 'bg-green-50 text-green-800 border-green-300' : 'bg-gray-50 text-gray-600 border-gray-300'}`}>
                            {x.nombre}{x.localidad ? ` (${x.localidad})` : ''} · {x.disponibles > 0 ? `${x.disponibles} disponible${x.disponibles === 1 ? '' : 's'}` : 'prestado'}
                          </a>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      <footer className="text-center text-sm text-gray-600 py-6 space-y-1">
        {red.contacto && <p>{red.contacto}</p>}
        <p>
          <a href="/superadmin" onClick={ir('/superadmin')} className="underline text-gray-500">Administración de la red</a>
        </p>
      </footer>
    </div>
  );
}
