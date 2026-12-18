import { useEffect, useState } from 'react';
import { parsearRuta } from '../lib/rutas';

// Ruta actual + navegación con la History API (atrás/adelante del navegador incluidos).
export function useRuta() {
  const [ruta, setRuta] = useState(() => parsearRuta(window.location.pathname));

  useEffect(() => {
    const alVolver = () => setRuta(parsearRuta(window.location.pathname));
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const navegar = (destino, { reemplazar = false } = {}) => {
    if (reemplazar) window.history.replaceState(null, '', destino);
    else window.history.pushState(null, '', destino);
    setRuta(parsearRuta(destino));
    window.scrollTo(0, 0);
  };

  return { ruta, navegar };
}
