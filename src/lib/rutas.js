// Rutas de la app (spec 006 R11). Sin dependencias: Vercel/Netlify sirven index.html para toda ruta.
//   /            → inicio: lista de bibliotecas activas
//   /b/:slug     → catálogo y panel de una biblioteca
//   /superadmin  → panel del super admin (spec 006 R14)
//   cualquier otra → no encontrada

export const SLUG = /^[a-z0-9-]{3,40}$/;

export function parsearRuta(pathname = '/') {
  // navegar() recibe rutas con ?consulta (p. ej. ?buscar= del portal, spec 013): no son parte del slug.
  const partes = pathname.split(/[?#]/)[0].replace(/\/+$/, '').split('/').filter(Boolean);
  if (partes.length === 0) return { tipo: 'inicio' };
  if (partes.length === 1 && partes[0] === 'superadmin') return { tipo: 'superadmin' };
  if (partes[0] === 'b' && partes.length === 2 && SLUG.test(partes[1])) {
    return { tipo: 'biblioteca', slug: partes[1] };
  }
  return { tipo: 'no_encontrada' };
}

export const rutaBiblioteca = (slug) => `/b/${slug}`;
