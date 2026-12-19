import React from 'react';
import { claseCdu, textoSobre } from '../../services/catalogo';

// Etiqueta de color de la clase CDU (colores fijos: identifican la clase en el estante, no el tema).
export function ChipCdu({ clase, texto }) {
  const c = claseCdu(clase);
  if (!c) return null;
  return (
    <span
      title={c.nombre}
      className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold whitespace-nowrap"
      style={{ backgroundColor: c.color, color: textoSobre(c.color) }}
    >
      {texto || c.codigo}
    </span>
  );
}
