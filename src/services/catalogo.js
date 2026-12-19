import { supabase } from '../lib/supabase';

// Catalogación escolar (spec 008 fase A). Arriba, funciones puras (con tests); abajo, acceso a datos.

// Espejo de public.clases_cdu: colores fijos, no cambian con el tema (significan una clase).
export const CLASES_CDU = [
  { codigo: '0', nombre: 'Generalidades', color: '#6b7280' },
  { codigo: '1', nombre: 'Filosofía y Psicología', color: '#7c3aed' },
  { codigo: '2', nombre: 'Religión', color: '#a16207' },
  { codigo: '3', nombre: 'Ciencias Sociales', color: '#ea580c' },
  { codigo: '5', nombre: 'Ciencias Naturales y Matemática', color: '#16a34a' },
  { codigo: '6', nombre: 'Tecnología y Salud', color: '#0891b2' },
  { codigo: '7', nombre: 'Arte, Juegos y Deportes', color: '#db2777' },
  { codigo: '8', nombre: 'Literatura', color: '#dc2626' },
  { codigo: '8-LIJ', nombre: 'Literatura Infantil y Juvenil', color: '#facc15' },
  { codigo: '9', nombre: 'Historia, Geografía y Biografías', color: '#2563eb' },
];

export const NIVELES = [
  ['inicial', 'Inicial'], ['primer_ciclo', '1.er ciclo'], ['segundo_ciclo', '2.º ciclo'],
  ['secundario', 'Secundario'], ['docentes', 'Docentes'],
];
export const GENEROS = [
  ['cuento', 'Cuento'], ['novela', 'Novela'], ['poesia', 'Poesía'], ['teatro', 'Teatro'],
  ['historieta', 'Historieta'], ['informativo', 'Informativo'], ['biografia', 'Biografía'], ['otro', 'Otro'],
];
export const TIPOS_MATERIAL = [
  ['libro', 'Libro'], ['manual', 'Manual'], ['revista', 'Revista'], ['mapa', 'Mapa'],
  ['juego', 'Juego'], ['dvd', 'DVD'], ['otro', 'Otro'],
];
export const PROCEDENCIAS = [
  ['compra', 'Compra'], ['donacion', 'Donación'], ['ministerio', 'Ministerio'], ['otro', 'Otro'], ['desconocida', 'Desconocida'],
];
export const ESTADOS_FISICOS = [['bueno', 'Bueno'], ['regular', 'Regular'], ['deteriorado', 'Deteriorado']];
export const MOTIVOS_BAJA = [
  ['deterioro', 'Deterioro'], ['extravio', 'Extravío'], ['no_devuelto', 'No devuelto'], ['descarte', 'Descarte'], ['otro', 'Otro'],
];

export const claseCdu = (codigo) => CLASES_CDU.find((c) => c.codigo === codigo) || null;

// Texto negro o blanco según la luminancia del fondo (el amarillo de LIJ pide texto oscuro).
export function textoSobre(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#000000';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#000000' : '#ffffff';
}

const sinTildes = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ARTICULOS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'the', 'a', 'an']);

// Signatura topográfica: CDU (o clase) + 3 letras del apellido + inicial del título sin artículo.
// "Hernández, José" · "Martín Fierro" · 82-1 → "82-1 HER m". Autor "José Hernández" usa la última palabra.
export function signaturaSugerida({ cdu, cdu_clase: clase, autor, titulo }) {
  const a = sinTildes(autor).trim();
  const apellido = a.includes(',') ? a.split(',')[0] : a.split(/\s+/).pop();
  const letrasAutor = (apellido || '').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase();
  const palabras = sinTildes(titulo).toLowerCase().split(/\s+/).filter(Boolean);
  const primera = palabras.find((p) => !ARTICULOS.has(p)) || palabras[0] || '';
  const inicial = primera.replace(/[^a-z0-9]/g, '').charAt(0);
  return [(cdu || clase || '').trim(), letrasAutor, inicial].filter(Boolean).join(' ');
}

export const formatoInventario = (n) => String(n ?? '').padStart(6, '0');

// Lista separada por comas → array sin vacíos ni repetidos.
export const listaDeTexto = (t) => [...new Set((t || '').split(',').map((s) => s.trim()).filter(Boolean))];

// Filtros del OPAC sobre libros con su obra embebida (libro.obras).
export function filtrarCatalogo(libros, { texto = '', nivel = '', area = '', genero = '', tipo = '', clase = '', soporte = '' } = {}) {
  const t = sinTildes(texto).toLowerCase().trim();
  return libros.filter((l) => {
    const o = l.obras || {};
    if (t && ![l.titulo, l.autor, l.isbn, ...(o.materias || [])].some((v) => sinTildes(v).toLowerCase().includes(t))) return false;
    if (nivel && !(o.niveles || []).includes(nivel)) return false;
    if (area && !(o.areas || []).includes(area)) return false;
    if (genero && o.genero !== genero) return false;
    if (tipo && (o.tipo_material || 'libro') !== tipo) return false;
    if (clase && o.cdu_clase !== clase) return false;
    // Soporte (fase D): 'fisico' = hay ejemplares en la biblioteca; 'digital' = tiene recursos.
    if (soporte === 'fisico' && l.fisico === false) return false;
    if (soporte === 'digital' && !(l.recursos || []).length) return false;
    return true;
  });
}

// Mensaje claro para errores conocidos de la base.
export function mensajeCatalogo(err) {
  if (err?.code === '23503') return 'El libro tiene ejemplares o préstamos registrados: no se puede eliminar. Dá de baja sus ejemplares.';
  if (err?.code === '23505') return 'Ese ejemplar ya está prestado.';
  return err?.message || 'Error desconocido';
}

// --- Acceso a datos -------------------------------------------------------------------------

const datos = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const CAMPOS_CLASIFICACION = ['cdu_clase', 'cdu', 'niveles', 'areas', 'materias', 'genero', 'tipo_material'];

export const cargarAreas = async (bibliotecaId) =>
  (datos(await supabase.from('areas_catalogo').select('nombre').eq('biblioteca_id', bibliotecaId).order('nombre')) || []).map((a) => a.nombre);

export const cargarMaterias = async (bibliotecaId) =>
  (datos(await supabase.from('materias_catalogo').select('nombre').eq('biblioteca_id', bibliotecaId).order('nombre')) || []).map((m) => m.nombre);


export const listarEjemplares = async (libroId) =>
  datos(await supabase.from('ejemplares').select('*').eq('libro_id', libroId).order('inventario')) || [];

// El número de inventario lo asigna la base (correlativo por biblioteca).
// p_lote (fase C) solo se envía si hay lote: así la llamada sigue andando con la firma anterior.
export const agregarEjemplares = async (libroId, cantidad, procedencia = 'compra', detalle = null, loteId = null) =>
  datos(await supabase.rpc('agregar_ejemplares', {
    p_libro: libroId, p_cantidad: cantidad, p_procedencia: procedencia, p_detalle: detalle, ...(loteId ? { p_lote: loteId } : {}),
  })) || [];

export const actualizarEjemplar = async (id, cambios) => datos(await supabase.from('ejemplares').update(cambios).eq('id', id));

export const darDeBaja = (id, motivo, detalle, fecha) =>
  actualizarEjemplar(id, { baja_motivo: motivo, baja_detalle: detalle || null, baja_fecha: fecha });

// Ejemplares sin baja y sin préstamo abierto, para elegir en un préstamo.
export async function ejemplaresLibres(libroId) {
  const [ejemplares, abiertos] = await Promise.all([
    supabase.from('ejemplares').select('id, inventario, estado_fisico').eq('libro_id', libroId).is('baja_fecha', null).order('inventario'),
    supabase.from('prestamos').select('ejemplar_id').eq('libro_id', libroId).neq('estado', 'devuelto'),
  ]);
  const ocupados = new Set((datos(abiertos) || []).map((p) => p.ejemplar_id));
  return (datos(ejemplares) || []).filter((e) => !ocupados.has(e.id));
}

// Suma las materias usadas al vocabulario de la biblioteca (sugerencias en la ficha).
export async function registrarMaterias(bibliotecaId, materias) {
  if (!materias.length) return;
  datos(await supabase.from('materias_catalogo')
    .upsert(materias.map((nombre) => ({ biblioteca_id: bibliotecaId, nombre })), { ignoreDuplicates: true }));
}

// Alta de un libro devolviendo su id y la obra que le asignó el trigger.
export const crearLibro = async (fila, bibliotecaId) =>
  datos(await supabase.from('libros').insert({ ...fila, biblioteca_id: bibliotecaId }).select('id, obra_id').single());

// --- Fase B: etiquetas y escaneo (R12–R14) ---------------------------------------------------

// Texto leído por el lector o la cámara → número de inventario (o null si no es uno).
export function leerInventario(codigo) {
  const t = String(codigo ?? '').trim();
  if (!/^\d{1,9}$/.test(t)) return null;
  const n = parseInt(t, 10);
  return n > 0 ? n : null;
}

// Qué hacer con un ejemplar escaneado: 'inexistente' | 'baja' | 'devolver' | 'prestar'.
export function accionEscaneo(ejemplar, prestamoAbierto) {
  if (!ejemplar) return 'inexistente';
  if (prestamoAbierto) return 'devolver';
  if (ejemplar.baja_fecha) return 'baja';
  return 'prestar';
}

const SELECT_ETIQUETA = 'id, inventario, fecha_ingreso, libro_id, libros(titulo, autor, signatura, obras(cdu_clase, cdu))';

// Ejemplares sin baja para imprimir etiquetas: ingresados desde una fecha, o de un libro.
export async function ejemplaresParaEtiquetas(bibliotecaId, { desde, libroId } = {}) {
  let q = supabase.from('ejemplares').select(SELECT_ETIQUETA).eq('biblioteca_id', bibliotecaId).is('baja_fecha', null);
  if (libroId) q = q.eq('libro_id', libroId);
  if (desde) q = q.gte('fecha_ingreso', desde);
  return datos(await q.order('inventario')) || [];
}

// Ejemplar escaneado con su libro y su préstamo abierto, si lo tiene. Solo lee.
export async function buscarPorInventario(bibliotecaId, inventario) {
  const ejemplar = datos(await supabase.from('ejemplares')
    .select('id, inventario, baja_fecha, baja_motivo, libro_id, libros(titulo, autor)')
    .eq('biblioteca_id', bibliotecaId).eq('inventario', inventario).maybeSingle());
  if (!ejemplar) return { ejemplar: null, prestamo: null };
  const prestamo = datos(await supabase.from('prestamos')
    .select('id, usuario_nombre, libro_titulo, fecha_devolucion_esperada')
    .eq('ejemplar_id', ejemplar.id).neq('estado', 'devuelto').maybeSingle());
  return { ejemplar, prestamo };
}
