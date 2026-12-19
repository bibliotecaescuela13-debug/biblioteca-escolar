// Formularios ↔ filas de usuarios, préstamos y libros (spec 004). Funciones puras, con tests.

export const USUARIO_VACIO = { nombre: '', tipo: 'docente', identificacion: '', grado: '', seccion: '', telefono: '', email: '' };
export const PRESTAMO_VACIO = { usuario_id: '', libro_id: '', fecha_devolucion_esperada: '', notas: '' };
export const LIBRO_VACIO = { titulo: '', autor: '', isbn: '', categoria: '', ubicacion: '', cantidad_total: '1', portada_url: '' };

// Fila → formulario: los null pasan a '' para que los inputs sean controlados.
const aFormulario = (vacio, fila, extra = {}) =>
  ({ ...Object.fromEntries(Object.keys(vacio).map((k) => [k, fila[k] ?? vacio[k] ?? ''])), ...extra });

export const formUsuario = (u) => aFormulario(USUARIO_VACIO, { ...u, tipo: u.tipo || 'docente' });
export const formPrestamo = (p) => aFormulario(PRESTAMO_VACIO, p);
export const formLibro = (l) => aFormulario(LIBRO_VACIO, l, { cantidad_total: String(l.cantidad_total || 1) });

// Préstamo: nombre y título se copian a propósito (foto histórica del dato).
export function filaPrestamo(form, { usuarios, libros, hoy, editando }) {
  const usuario = usuarios.find((u) => u.id === form.usuario_id);
  const libro = libros.find((l) => l.id === form.libro_id);
  if (!usuario || !libro) return { error: 'Seleccioná usuario y libro válidos.' };
  const fila = {
    usuario_id: form.usuario_id,
    libro_id: form.libro_id,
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

// Libro: en una edición NO se envía cantidad_disponible (la ajusta el trigger por total, regla 2).
// En un alta el trigger no corre (es before update): el ejemplar nuevo arranca con todo disponible.
export function filaLibro(form, { editando, obraId }) {
  const total = parseInt(form.cantidad_total, 10) || 1;
  const fila = {
    titulo: form.titulo,
    autor: form.autor || null,
    isbn: form.isbn || null,
    categoria: form.categoria || null,
    ubicacion: form.ubicacion || null,
    portada_url: form.portada_url || null,
    cantidad_total: total,
  };
  if (!editando) {
    fila.cantidad_disponible = total;
    fila.estado = total > 0 ? 'disponible' : 'prestado';
    if (obraId) fila.obra_id = obraId; // si no, el trigger busca o crea la obra
  }
  return fila;
}
