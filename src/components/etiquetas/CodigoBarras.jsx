import React from 'react';
import { barrasCode128 } from '../../lib/code128';

// SVG del código de barras Code 128. `alto` en mm; el ancho se ajusta a la caja (preserveAspectRatio none).
export function CodigoBarras({ texto, alto = 12, className = '' }) {
  let codigo;
  try {
    codigo = barrasCode128(texto);
  } catch {
    return null;
  }
  const silencio = 10; // zona de silencio a cada lado, en módulos (exigida por los lectores)
  const total = codigo.ancho + silencio * 2;
  return (
    <svg
      viewBox={`0 0 ${total} 100`}
      preserveAspectRatio="none"
      style={{ height: `${alto}mm` }}
      className={`w-full ${className}`}
      role="img"
      aria-label={`Código de barras ${texto}`}
    >
      <rect width={total} height="100" fill="#fff" />
      {codigo.barras.map((b) => <rect key={b.x} x={b.x + silencio} width={b.w} height="100" fill="#000" />)}
    </svg>
  );
}
