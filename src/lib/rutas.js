// Rutas de la app (spec 006 R11). Sin dependencias: Netlify sirve index.html para toda ruta.
//   /            → inicio: lista de bibliotecas activas
//   /b/:slug     → catálogo y panel de una biblioteca
//   cualquier otra → no encontrada

const SLUG = /^[a-z0-9-]{3,40}$/;

export function parsearRuta(pathname = '/') {
  const partes = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (partes.length === 0) return { tipo: 'inicio' };
  if (partes[0] === 'b' && partes.length === 2 && SLUG.test(partes[1])) {
    return { tipo: 'biblioteca', slug: partes[1] };
  }
  return { tipo: 'no_encontrada' };
}

export const rutaBiblioteca = (slug) => `/b/${slug}`;
