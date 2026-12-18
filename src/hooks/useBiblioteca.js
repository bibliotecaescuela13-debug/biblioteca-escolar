import { useEffect, useState } from 'react';
import { BIBLIOTECA_RESPALDO, cargarBiblioteca } from '../services/biblioteca';

// Carga la biblioteca de la URL y aplica su tema a <html data-tema="...">.
// estado: 'cargando' | 'lista' | 'no_encontrada' | 'sin_conexion' (usa el respaldo).
export function useBiblioteca(slug) {
  const [biblioteca, setBiblioteca] = useState(null);
  const [estado, setEstado] = useState('cargando');

  useEffect(() => {
    let vigente = true;
    setEstado('cargando');
    cargarBiblioteca(slug)
      .then((b) => {
        if (!vigente) return;
        setBiblioteca(b);
        setEstado(b ? 'lista' : 'no_encontrada');
      })
      .catch(() => {
        if (!vigente) return;
        setBiblioteca(BIBLIOTECA_RESPALDO);
        setEstado('sin_conexion');
      });
    return () => {
      vigente = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!biblioteca) return;
    document.documentElement.dataset.tema = biblioteca.tema;
    document.title = `${biblioteca.nombre}${biblioteca.escuela ? ` | ${biblioteca.escuela}` : ''}`;
  }, [biblioteca]);

  return { biblioteca, estado };
}
