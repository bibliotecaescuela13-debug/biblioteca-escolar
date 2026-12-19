import React, { useState } from 'react';
import { Globe, Library, Loader2 } from 'lucide-react';
import { Input } from '../ui';
import { buscarObras } from '../../services/obras';
import { fetchBookCandidates } from '../../services/bookLookup';

// Spec 006 R17: primero el catálogo compartido (`obras`); si no está, Google Books y Open Library.
// onElegir(datos, obraId): obraId es null cuando el dato viene de internet (la obra la crea la base).
export function BuscadorObras({ onElegir, toastError }) {
  const [termino, setTermino] = useState('');
  const [cargando, setCargando] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [origen, setOrigen] = useState(null); // 'obras' | 'internet'
  const [mensaje, setMensaje] = useState('');

  const limpiar = () => {
    setResultados([]);
    setOrigen(null);
  };

  const buscarEnInternet = async () => {
    const externos = await fetchBookCandidates(termino);
    if (!externos.length) {
      setMensaje('No se encontraron resultados. Podés completar los datos manualmente.');
      return;
    }
    setResultados(externos);
    setOrigen('internet');
  };

  const buscar = async () => {
    if (!termino.trim()) return;
    setCargando(true);
    setMensaje('');
    limpiar();
    try {
      const propias = await buscarObras(termino);
      if (propias.length) {
        setResultados(propias);
        setOrigen('obras');
      } else {
        await buscarEnInternet();
      }
    } catch (error) {
      toastError(`Error buscando: ${error.message}`);
    } finally {
      setCargando(false);
    }
  };

  const verInternet = async () => {
    setCargando(true);
    limpiar();
    try {
      await buscarEnInternet();
    } catch (error) {
      toastError(`Error buscando: ${error.message}`);
    } finally {
      setCargando(false);
    }
  };

  const elegir = (libro) => {
    onElegir(libro, origen === 'obras' ? libro.id : null);
    limpiar();
    setMensaje(origen === 'obras' ? 'Obra del catálogo compartido aplicada.' : 'Datos aplicados al formulario.');
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-secundario-400">
      <h3 className="text-xl font-bold text-gray-800 mb-1">Buscar la obra</h3>
      <p className="text-sm text-gray-600 mb-3">Primero en el catálogo compartido de las bibliotecas; si no está, en internet.</p>
      <div className="flex flex-col md:flex-row gap-3">
        <Input
          value={termino}
          onChange={(e) => setTermino(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), buscar())}
          placeholder="Buscar por ISBN o título..."
          className="flex-1"
        />
        <button
          type="button"
          onClick={buscar}
          disabled={cargando}
          className="bg-gradient-to-r from-primario-600 to-secundario-700 text-white font-semibold px-4 py-3 rounded-xl disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {cargando && <Loader2 className="w-4 h-4 animate-spin" />}
          Buscar
        </button>
      </div>
      {mensaje && <p className="text-primario-700 bg-primario-50 rounded-lg px-3 py-2 mt-3 text-sm font-medium">{mensaje}</p>}
      {resultados.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            {origen === 'obras' ? <Library className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
            {origen === 'obras' ? 'En el catálogo compartido' : 'Encontrado en internet'}
          </p>
          {resultados.map((libro, idx) => (
            <button
              key={libro.id || `${libro.titulo}-${idx}`}
              type="button"
              onClick={() => elegir(libro)}
              className="w-full text-left bg-primario-50 hover:bg-primario-100 border border-primario-200 rounded-lg p-3"
            >
              <p className="font-semibold text-primario-900">{libro.titulo}</p>
              <p className="text-sm text-primario-700">{libro.autor || 'Autor no especificado'} · {libro.isbn || 'ISBN sin dato'}</p>
            </button>
          ))}
          {origen === 'obras' && (
            <button type="button" onClick={verInternet} className="text-sm text-primario-700 underline">
              No es ninguna de estas: buscar en internet
            </button>
          )}
        </div>
      )}
    </div>
  );
}
