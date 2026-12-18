import React from 'react';
import { useRuta } from './hooks/useRuta';
import { PaginaInicio } from './pages/PaginaInicio';
import { PaginaNoEncontrada } from './pages/PaginaNoEncontrada';
import AppBiblioteca from './AppBiblioteca';

// Ruteador mínimo (spec 006 §3.6): '/' portada, '/b/:slug' una biblioteca, el resto 404.
export default function App() {
  const { ruta, navegar } = useRuta();
  const irAlInicio = () => navegar('/');

  if (ruta.tipo === 'inicio') return <PaginaInicio navegar={navegar} />;
  if (ruta.tipo === 'biblioteca') {
    // key: al cambiar de biblioteca se descarta todo el estado de la anterior.
    return <AppBiblioteca key={ruta.slug} slug={ruta.slug} navegar={navegar} onInicio={irAlInicio} />;
  }
  return <PaginaNoEncontrada mensaje="Página no encontrada." onInicio={irAlInicio} />;
}
