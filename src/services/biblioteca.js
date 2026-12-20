import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Identidad de cada biblioteca (spec 006 R20–R22) y recursos del OPAC.

export const TEMAS = ['calido', 'bosque', 'oceano', 'uva'];

// Recursos que mostraba la app antes de que cada biblioteca tuviera los suyos.
const RECURSOS_MARIANO_MORENO = [
  {
    icono: '📘',
    titulo: 'Seguinos en Facebook',
    descripcion: 'Novedades, eventos y noticias de la Escuela N° 13 "Blanco Encalada".',
    url: 'https://www.facebook.com/61574999103555',
  },
  {
    icono: '📝',
    titulo: 'App Notitas',
    descripcion: 'Herramienta para crear y previsualizar notitas para imprimir. Ideal para comunicados rápidos.',
    url: 'https://wox9000.github.io/app-Notitas/',
  },
  {
    icono: '🔤',
    titulo: 'Convertir Apellidos',
    descripcion: 'Utilidad para formatear y ordenar listas de nombres y apellidos por género. Muy útil para docentes.',
    url: 'https://wox9000.github.io/appConvertirApellidos/',
  },
];

// Solo se usa si Supabase no está configurado o no responde: la app nunca queda sin nombre.
export const BIBLIOTECA_RESPALDO = {
  id: null,
  slug: 'mariano-moreno',
  nombre: 'Biblioteca Mariano Moreno',
  escuela: 'Escuela N° 13 "Blanco Encalada"',
  direccion: 'Eva Perón 651',
  localidad: 'General Ramírez, Entre Ríos',
  logo_url: null,
  tema: 'calido',
  recursos: RECURSOS_MARIANO_MORENO,
};

// Solo enlaces http(s): un recurso cargado en la base no puede inyectar javascript: en un <a>.
const esUrlSegura = (url) => {
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
};

export function normalizarRecursos(recursos) {
  if (!Array.isArray(recursos)) return [];
  return recursos
    .filter((r) => r && typeof r.titulo === 'string' && r.titulo.trim() && esUrlSegura(r.url))
    .map((r) => ({
      icono: typeof r.icono === 'string' && r.icono ? r.icono : '🔗',
      titulo: r.titulo.trim(),
      descripcion: typeof r.descripcion === 'string' ? r.descripcion : '',
      url: r.url,
    }));
}

// Lo que viene de la base, sin inventar datos: los campos vacíos quedan vacíos.
export function normalizarBiblioteca(fila) {
  return {
    id: fila.id,
    slug: fila.slug,
    nombre: fila.nombre,
    escuela: fila.escuela || '',
    direccion: fila.direccion || '',
    localidad: fila.localidad || '',
    departamento: fila.departamento || '', // spec 013
    logo_url: fila.logo_url && esUrlSegura(fila.logo_url) ? fila.logo_url : null,
    tema: TEMAS.includes(fila.tema) ? fila.tema : 'calido',
    // Si la columna recursos todavía no existe (migración fase 3 sin aplicar), no se muestra nada.
    recursos: normalizarRecursos(fila.recursos),
  };
}

// "Eva Perón 651, General Ramírez, Entre Ríos" (omite partes vacías).
export const ubicacionCompleta = (b) => [b.direccion, b.localidad].filter(Boolean).join(', ');

// Devuelve null si no existe o está inactiva (el RLS solo deja ver bibliotecas activas).
export async function cargarBiblioteca(slug) {
  if (!isSupabaseConfigured) return BIBLIOTECA_RESPALDO;
  // select('*'): tolera columnas nuevas que aún no estén en producción.
  const { data, error } = await supabase.from('bibliotecas').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data ? normalizarBiblioteca(data) : null;
}

export async function listarBibliotecas() {
  if (!isSupabaseConfigured) return [BIBLIOTECA_RESPALDO];
  const { data, error } = await supabase.from('bibliotecas').select('*').order('nombre');
  if (error) throw error;
  return (data || []).map(normalizarBiblioteca);
}
