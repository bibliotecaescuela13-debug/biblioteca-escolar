import React from 'react';

export function Seccion({ titulo, ayuda, children }) {
  return (
    <section className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-primario-500 space-y-4">
      <div>
        <h3 className="text-xl font-bold text-gray-800">{titulo}</h3>
        {ayuda && <p className="text-sm text-gray-600">{ayuda}</p>}
      </div>
      {children}
    </section>
  );
}

export const boton = 'bg-primario-600 hover:bg-primario-700 text-white text-sm font-semibold px-3 py-2 rounded-lg disabled:opacity-50';
export const botonSecundario = 'border-2 border-primario-300 text-primario-800 hover:bg-primario-50 text-sm font-semibold px-3 py-1.5 rounded-lg';
export const campo = 'px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-primario-500';
