// Formularios ↔ filas de usuarios, préstamos y libros (spec 004). Funciones puras, con tests.

export const USUARIO_VACIO = { nombre: '', tipo: 'docente', identificacion: '', grado: '', seccion: '', telefono: '', email: '' };
export const PRESTAMO_VACIO = { usuario_id: '', libro_id: '', ejemplar_id: '', fecha_devolucion_esperada: '', notas: '' };
export const LIBRO_VACIO = {
  titulo: '', autor: '', isbn: '', categoria: '', ubicacion: '', portada_url: '', signatura: '',
  // Alta: cuántos ejemplares crear y de dónde vienen (spec 008; el stock lo calcula la base).
  cantidad_total: '1', procedencia: 'compra',
  // Clasificación de la obra (spec 008 R6–R10).
  cdu_clase: '', cdu: '', niveles: [], areas: [], materias: '', genero: '', tipo_material: 'libro',
};

// Fila → formulario: los null pasan a '' para que los inputs sean controlados.
const aFormulario = (vacio, fila, extra = {}) =>
  ({ ...Object.fromEntries(Object.keys(vacio).map((k) => [k, fila[k] ?? vacio[k] ?? ''])), ...extra });

export const formUsuario = (u) => aFormulario(USUARIO_VACIO, { ...u, tipo: u.tipo || 'docente' });
export const formPrestamo = (p) => aFormulario(PRESTAMO_VACIO, p);
export function formLibro(l) {
  const o = l.obras || {};
  return aFormulario(LIBRO_VACIO, { ...l, ...o, titulo: l.titulo, autor: l.autor, isbn: l.isbn, categoria: l.categoria, portada_url: l.portada_url }, {
    cantidad_total: String(l.cantidad_total || 1),
    niveles: o.niveles || [],
    areas: o.areas || [],
    materias: (o.materias || []).join(', '),
    tipo_material: o.tipo_material || 'libro',
  });
}

// Formulario → columnas de la obra (ficha bibliográfica + clasificación compartida).
export const filaObra = (form) => ({
  titulo: form.titulo,
  autor: form.autor || null,
  isbn: form.isbn || null,
  categoria: form.categoria || null,
  portada_url: form.portada_url || null,
  cdu_clase: form.cdu_clase || null,
  cdu: form.cdu?.trim() || null,
  niveles: form.niveles || [],
  areas: form.areas || [],
  materias: [...new Set((form.materias || '').split(',').map((m) => m.trim()).filter(Boolean))],
  genero: form.genero || null,
  tipo_material: form.tipo_material || 'libro',
});

// Préstamo: nombre y título se copian a propósito (foto histórica del dato).
export function filaPrestamo(form, { usuarios, libros, hoy, editando }) {
  const usuario = usuarios.find((u) => u.id === form.usuario_id);
  const libro = libros.find((l) => l.id === form.libro_id);
  if (!usuario || !libro) return { error: 'Seleccioná usuario y libro válidos.' };
  const fila = {
    usuario_id: form.usuario_id,
    libro_id: form.libro_id,
    ejemplar_id: form.ejemplar_id || null, // spec 008: qué ejemplar físico sale
    usuario_nombre: usuario.nombre,
    libro_titulo: libro.titulo,
    fecha_prestamo: hoy,
    fecha_devolucion_esperada: form.fecha_devolucion_esperada,
    estado: 'activo',
    notas: form.notas || null,
  };
  if (editando) fila.fecha_devolucion_real = null;
  return { fila };
}

// Libro: nunca se envía stock (spec 008: lo recalcula la base desde ejemplares y préstamos).
// Los ejemplares del alta se crean aparte con agregarEjemplares().
export function filaLibro(form, { editando, obraId }) {
  const fila = {
    titulo: form.titulo,
    autor: form.autor || null,
    isbn: form.isbn || null,
    categoria: form.categoria || null,
    ubicacion: form.ubicacion || null,
    portada_url: form.portada_url || null,
    signatura: form.signatura?.trim() || null,
  };
  if (!editando && obraId) fila.obra_id = obraId; // si no, el trigger busca o crea la obra
  return fila;
}
