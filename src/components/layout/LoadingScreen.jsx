import React from 'react';

export function LoadingScreen({ nombre }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primario-50 via-secundario-50 to-acento-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-primario-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xl text-primario-900 font-semibold">Cargando {nombre || 'la biblioteca'}...</p>
      </div>
    </div>
  );
}
