import { useEffect, useState } from 'react';
import { BIBLIOTECA_RESPALDO, cargarBiblioteca } from '../services/biblioteca';

// Carga la identidad de la biblioteca y aplica su tema a <html data-tema="...">.
export function useBiblioteca({ onError } = {}) {
  const [biblioteca, setBiblioteca] = useState(BIBLIOTECA_RESPALDO);

  useEffect(() => {
    let vigente = true;
    cargarBiblioteca()
      .then((b) => vigente && setBiblioteca(b))
      .catch((error) => onError?.(`No se pudieron cargar los datos de la biblioteca: ${error.message}`));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.tema = biblioteca.tema;
    document.title = `${biblioteca.nombre}${biblioteca.escuela ? ` | ${biblioteca.escuela}` : ''}`;
  }, [biblioteca]);

  return biblioteca;
}
