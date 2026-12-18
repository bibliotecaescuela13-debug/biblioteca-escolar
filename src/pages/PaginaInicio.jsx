import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { listarBibliotecas, ubicacionCompleta } from '../services/biblioteca';
import { rutaBiblioteca } from '../lib/rutas';
import { LoadingScreen } from '../components/layout';

// Portada: lista las bibliotecas activas. Con una sola, entra directo (spec 006 R4).
export function PaginaInicio({ navegar }) {
  const [bibliotecas, setBibliotecas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.tema = 'calido';
    document.title = 'Bibliotecas escolares';
    listarBibliotecas()
      .then((lista) => {
        const conSlug = lista.filter((b) => b.slug);
        if (conSlug.length === 1) navegar(rutaBiblioteca(conSlug[0].slug), { reemplazar: true });
        else setBibliotecas(conSlug);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-8 text-red-700">No se pudo cargar la lista de bibliotecas: {error}</div>;
  if (!bibliotecas) return <LoadingScreen nombre="Bibliotecas escolares" />;

  return (
    <div className="min-h-screen bg-primario-50 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-primario-600" /> Bibliotecas escolares
        </h1>
        {bibliotecas.length === 0 && <p className="text-gray-600">Todavía no hay bibliotecas activas.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bibliotecas.map((b) => (
            <a
              key={b.slug}
              href={rutaBiblioteca(b.slug)}
              onClick={(e) => { e.preventDefault(); navegar(rutaBiblioteca(b.slug)); }}
              className="bg-white rounded-xl shadow p-5 hover:shadow-lg border-l-4 border-primario-500 block"
            >
              <h2 className="font-bold text-lg text-primario-900">{b.nombre}</h2>
              {b.escuela && <p className="text-sm text-gray-700">{b.escuela}</p>}
              {ubicacionCompleta(b) && <p className="text-xs text-gray-500">{ubicacionCompleta(b)}</p>}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
