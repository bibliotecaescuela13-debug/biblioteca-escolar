import React, { useMemo, useState } from 'react';
import { Library, Search } from 'lucide-react';

export function ModuloOPAC({ libros, biblioteca }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim();
    if (!term) return libros;
    return libros.filter((l) => (l.titulo || '').toLowerCase().includes(term) || (l.autor || '').toLowerCase().includes(term));
  }, [libros, query]);

  const recursos = [
    {
      icon: '📘',
      title: 'Seguinos en Facebook',
      description: `Novedades, eventos y noticias de la ${biblioteca.escuela || biblioteca.nombre}.`,
      url: 'https://www.facebook.com/61574999103555',
    },
    {
      icon: '📝',
      title: 'App Notitas',
      description: 'Herramienta para crear y previsualizar notitas para imprimir. Ideal para comunicados rápidos.',
      url: 'https://wox9000.github.io/app-Notitas/',
    },
    {
      icon: '🔤',
      title: 'Convertir Apellidos',
      description: 'Utilidad para formatear y ordenar listas de nombres y apellidos por género. Muy útil para docentes.',
      url: 'https://wox9000.github.io/appConvertirApellidos/',
    },
  ];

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
            placeholder="Buscar por título o autor"
            className="w-full border-2 border-primario-200 rounded-xl py-2.5 pl-10 pr-4 focus:border-primario-500 focus:ring-2 focus:ring-primario-200"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((l) => {
          const disponible = (l.cantidad_disponible ?? 0) > 0;
          return (
            <article key={l.id} className="bg-white rounded-xl shadow-lg p-5 border-l-4 border-secundario-500 hover:shadow-xl transition-all">
              <h3 className="font-bold text-lg text-gray-800">{l.titulo}</h3>
              <p className="text-gray-600">{l.autor || 'Autor no especificado'}</p>
              <div className="mt-3 text-sm text-gray-600 space-y-1">
                <p><span className="font-semibold">ISBN:</span> {l.isbn || '—'}</p>
                <p><span className="font-semibold">Categoría:</span> {l.categoria || '—'}</p>
                <p><span className="font-semibold">Ubicación:</span> {l.ubicacion || '—'}</p>
              </div>
              <span className={`mt-4 inline-flex px-3 py-1 rounded-full text-xs font-semibold ${disponible ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {disponible ? 'Disponible' : 'Prestado'}
              </span>
            </article>
          );
        })}
      </div>

      <section className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-secundario-500">
        <h3 className="text-2xl font-bold text-gray-800 mb-4">Recursos y herramientas</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recursos.map((item) => (
            <article key={item.title} className="rounded-xl border border-primario-200 bg-gradient-to-br from-primario-50 to-secundario-100 p-5 shadow hover:shadow-lg transition-all">
              <div className="text-3xl mb-2">{item.icon}</div>
              <h4 className="font-bold text-primario-900 text-lg">{item.title}</h4>
              <p className="text-sm text-primario-800 mt-2 min-h-[72px]">{item.description}</p>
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
    </section>
  );
}
