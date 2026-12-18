import React from 'react';
import { BookOpen } from 'lucide-react';

export function PaginaNoEncontrada({ mensaje = 'No encontramos esa biblioteca.', onInicio }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-primario-50 p-6">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center space-y-4">
        <BookOpen className="w-12 h-12 mx-auto text-primario-600" />
        <h1 className="text-2xl font-bold text-gray-800">{mensaje}</h1>
        <p className="text-gray-600">Puede que la dirección esté mal escrita o que la biblioteca no esté activa.</p>
        <button onClick={onInicio} className="bg-primario-600 hover:bg-primario-700 text-white font-semibold px-4 py-2 rounded-lg">
          Ver bibliotecas
        </button>
      </div>
    </div>
  );
}
