import React from 'react';

// Etiqueta visible + ayuda breve para un campo de formulario (el placeholder se borra al escribir).
export function Campo({ etiqueta, ayuda, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-sm font-semibold text-gray-700">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-xs text-gray-500 leading-snug">{ayuda}</span>}
    </label>
  );
}
