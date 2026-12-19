import { supabase } from '../lib/supabase';

// Recursos digitales para socios y reporte de emails (spec 008 fase D).
// La URL nunca se pide en un select (la base lo rechaza): solo abrirRecurso() y urlRecurso().

export const FORMATOS = [
  ['libro_digital', 'Libro digital'], ['audiolibro', 'Audiolibro'], ['pelicula', 'Película'], ['video', 'Video'],
  ['musica', 'Música'], ['podcast', 'Podcast'], ['sitio', 'Sitio web'], ['juego', 'Juego'],
];
export const etiquetaFormato = (f) => (FORMATOS.find(([v]) => v === f) || [f, f])[1];

export const esUrlSegura = (url) => /^https:\/\/[^\s]+$/.test((url || '').trim());

const OBRA = 'obras(titulo, autor, isbn, portada_url, categoria, cdu_clase, cdu, niveles, areas, materias, genero, tipo_material)';
const COLS_PUBLICAS = 'id, obra_id, formato, descripcion, fuente, licencia, activo';
const COLS_ADMIN = `${COLS_PUBLICAS}, estado_enlace, revisado_en, aperturas, created_at`;

const datos = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// --- Funciones puras ---------------------------------------------------------------------------

// Formato probable según el sitio o la extensión (se puede cambiar antes de guardar).
export function formatoDesdeUrl(url, porDefecto = 'libro_digital') {
  const u = (url || '').toLowerCase();
  if (/youtube\.com|youtu\.be|vimeo\.com/.test(u)) return 'video';
  if (/spotify\.com\/(episode|show)|ivoox|anchor\.fm/.test(u)) return 'podcast';
  if (/spotify\.com|soundcloud\.com|\.mp3(\?|$)/.test(u)) return 'musica';
  if (/\.(pdf|epub)(\?|$)/.test(u)) return 'libro_digital';
  if (/\.(mp4|mkv|avi)(\?|$)/.test(u)) return 'pelicula';
  return porDefecto;
}

// Lote de recursos (una línea por recurso): «Título  https://…» con cualquier separador
// (tabulación al pegar desde una planilla, «;», «|», «,» o espacio). Mínimo: título + URL.
// Devuelve [{ linea, titulo, url, formato, error }]; las líneas vacías y los encabezados se ignoran.
export function parseLoteDigital(texto, { formato = '' } = {}) {
  const vistas = new Set();
  return String(texto || '')
    .split(/\r?\n/)
    .map((cruda, i) => ({ cruda: cruda.trim(), linea: i + 1 }))
    .filter(({ cruda }) => cruda && !/^(t[ií]tulo|etiqueta|nombre)\s*[\t;|,]/i.test(cruda))
    .map(({ cruda, linea }) => {
      const m = cruda.match(/https?:\/\/\S+/i);
      const url = m ? m[0].replace(/[;,|]+$/, '') : '';
      const titulo = (m ? cruda.replace(m[0], ' ') : cruda).replace(/[\t;|]+/g, ' ').replace(/\s*,\s*$/, '').replace(/^\s*,\s*/, '').replace(/\s+/g, ' ').trim();
      let error = null;
      if (!url) error = 'Falta la URL';
      else if (!esUrlSegura(url)) error = 'La URL tiene que empezar con https://';
      else if (!titulo) error = 'Falta el título';
      else if (vistas.has(url)) error = 'URL repetida en el lote';
      if (url) vistas.add(url);
      return { linea, titulo, url, formato: formato || formatoDesdeUrl(url), error };
    });
}

// Catálogo unificado (R22–R23): una ficha por obra con el libro físico (si hay) y sus recursos.
// Los libros sin obra o sin recursos quedan como estaban; las obras solo digitales suman una ficha.
export function unirCatalogo(libros, recursos) {
  const porObra = new Map();
  recursos.forEach((r) => porObra.set(r.obra_id, [...(porObra.get(r.obra_id) || []), r]));
  const usados = new Set();
  const fisicos = libros.map((l) => {
    const propios = (l.obra_id && porObra.get(l.obra_id)) || [];
    if (propios.length) usados.add(l.obra_id);
    return { ...l, fisico: true, recursos: propios };
  });
  const digitales = [...porObra.entries()]
    .filter(([obraId]) => !usados.has(obraId))
    .map(([obraId, rs]) => {
      const o = rs[0].obras || {};
      return { id: `obra-${obraId}`, obra_id: obraId, titulo: o.titulo, autor: o.autor, isbn: o.isbn, portada_url: o.portada_url, categoria: o.categoria, obras: o, fisico: false, recursos: rs };
    });
  return [...fisicos, ...digitales].sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'es'));
}

// Reporte .txt de emails para "Compartir" de Google Drive (R24c). Sin `desde`: todos los activos,
// uno por línea y separados por coma. Con `desde`: altas (dar acceso) y bajas (quitar acceso).
export function textoReporteSocios(filas, desde = null) {
  const lista = (emails) => emails.map((e, i) => (i < emails.length - 1 ? `${e},` : e)).join('\n');
  if (!desde) return `${lista(filas.filter((f) => !f.baja_en).map((f) => f.email))}\n`;
  const altas = filas.filter((f) => !f.baja_en).map((f) => f.email);
  const bajas = filas.filter((f) => f.baja_en).map((f) => f.email);
  return [
    `DAR ACCESO (altas desde ${desde}): ${altas.length}`,
    lista(altas),
    '',
    `QUITAR ACCESO (bajas desde ${desde}): ${bajas.length}`,
    lista(bajas),
    '',
  ].join('\n');
}

// Descarga un texto como archivo (no queda copia en el servidor: R24c, Ley 25.326).
export function descargarTexto(nombre, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const MENSAJE_SOCIO = {
  alta: 'Socio dado de alta.',
  reactivado: 'Socio reactivado.',
  ya_socio: 'Esa cuenta ya es socia.',
  ya_miembro: 'Esa cuenta ya tiene acceso (es admin o estudiante de la biblioteca).',
  invitado: 'Invitación guardada: será socio/a apenas entre con Google por primera vez.',
};

// --- Datos ---------------------------------------------------------------------------------------

export const cargarRecursosPublicos = async (bibliotecaId) =>
  datos(await supabase.from('recursos_digitales').select(`${COLS_PUBLICAS}, ${OBRA}`)
    .eq('biblioteca_id', bibliotecaId).eq('activo', true)) || [];

export const cargarRecursosAdmin = async (bibliotecaId) =>
  datos(await supabase.from('recursos_digitales').select(`${COLS_ADMIN}, ${OBRA}`)
    .eq('biblioteca_id', bibliotecaId).order('created_at', { ascending: false })) || [];

export async function crearRecurso(fila, bibliotecaId) {
  datos(await supabase.from('recursos_digitales').insert({ ...fila, url: fila.url.trim(), biblioteca_id: bibliotecaId }));
}

export async function actualizarRecurso(id, cambios) {
  datos(await supabase.from('recursos_digitales').update(cambios).eq('id', id));
}

// Obra nueva para un recurso solo digital (si no se eligió una del catálogo compartido).
export const crearObra = async (fila) => datos(await supabase.from('obras').insert(fila).select('id').single()).id;

export const urlRecurso = async (id) => datos(await supabase.rpc('url_recurso', { p_id: id }));

// Abre la pestaña ANTES de pedir la URL (si no, el navegador bloquea la ventana emergente)
// y le corta el acceso a esta página (equivale a rel="noopener noreferrer").
export async function abrirEnPestania(obtenerUrl) {
  const ventana = window.open('', '_blank');
  try {
    const url = await obtenerUrl();
    if (!ventana) return window.location.assign(url);
    ventana.opener = null;
    ventana.location.replace(url);
  } catch (err) {
    ventana?.close();
    throw err;
  }
}

export const abrirRecurso = (id) => abrirEnPestania(async () => datos(await supabase.rpc('abrir_recurso', { p_id: id })));
export const probarRecurso = (id) => abrirEnPestania(() => urlRecurso(id));

export const listarSocios = async (bibliotecaId, desde = null) =>
  datos(await supabase.rpc('emails_socios', { p_biblioteca: bibliotecaId, p_desde: desde })) || [];
export const asignarSocio = async (bibliotecaId, email) =>
  datos(await supabase.rpc('asignar_socio', { p_biblioteca: bibliotecaId, p_email: email }));
export const quitarSocio = async (bibliotecaId, email) =>
  datos(await supabase.rpc('quitar_socio', { p_biblioteca: bibliotecaId, p_email: email }));
