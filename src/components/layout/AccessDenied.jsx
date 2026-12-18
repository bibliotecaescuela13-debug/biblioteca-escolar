import React from 'react';

export function AccessDenied({ onLogout, nombreBiblioteca }) {
  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-red-500">
      <h2 className="text-2xl font-bold text-red-700 mb-2">Acceso Denegado</h2>
      <p className="text-gray-700 mb-4">Esta cuenta no está autorizada para el panel de {nombreBiblioteca || 'esta biblioteca'}.</p>
      <button onClick={onLogout} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold">
        Cerrar sesión
      </button>
    </div>
  );
}
