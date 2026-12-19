// Préstamos vencidos y aperturas de recursos digitales (spec 009). Funciones puras, con tests.

// Días entre dos fechas ISO (YYYY-MM-DD), sin husos horarios de por medio.
const aDia = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};
export const diasEntre = (desde, hasta) => aDia(hasta) - aDia(desde);

const TIPO_CURSO = { docente: 'Docentes', padre: 'Familias' };

// Curso para agrupar: los estudiantes por grado y sección; el resto por tipo.
export function cursoDe(usuario) {
  if (!usuario) return 'Sin datos del usuario';
  if (usuario.tipo === 'estudiante') {
    const curso = [usuario.grado && `${usuario.grado}°`, usuario.seccion && `"${usuario.seccion}"`].filter(Boolean).join(' ');
    return curso ? `Estudiantes ${curso}` : 'Estudiantes sin curso';
  }
  return TIPO_CURSO[usuario.tipo] || 'Otros';
}

// Préstamos no devueltos con la fecha de devolución pasada, del más atrasado al menos.
export function vencidosDe(prestamos, usuarios, hoy) {
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  return prestamos
    .filter((p) => p.estado !== 'devuelto' && p.fecha_devolucion_esperada && p.fecha_devolucion_esperada < hoy)
    .map((p) => {
      const usuario = porId.get(p.usuario_id) || null;
      return { ...p, dias: diasEntre(p.fecha_devolucion_esperada, hoy), usuario, curso: cursoDe(usuario) };
    })
    .sort((a, b) => b.dias - a.dias || (a.usuario_nombre || '').localeCompare(b.usuario_nombre || '', 'es'));
}

// Agrupa por curso, con los cursos ordenados alfabéticamente.
export function agruparPorCurso(vencidos) {
  const grupos = new Map();
  vencidos.forEach((v) => grupos.set(v.curso, [...(grupos.get(v.curso) || []), v]));
  return [...grupos.entries()]
    .map(([curso, items]) => ({ curso, items }))
    .sort((a, b) => a.curso.localeCompare(b.curso, 'es', { numeric: true }));
}

// Mensaje para copiar y mandar al docente del curso (WhatsApp, cuaderno de comunicados…).
export function textoRecordatorio({ curso, items }, biblioteca, hoy) {
  const lineas = items.map((v) => `• ${v.usuario_nombre}: «${v.libro_titulo}» (vencía el ${v.fecha_devolucion_esperada.split('-').reverse().join('/')})`);
  return [
    `${biblioteca} — libros para devolver (${curso}, al ${hoy.split('-').reverse().join('/')}):`,
    ...lineas,
    '¡Gracias por ayudarnos a que los libros vuelvan al estante!',
  ].join('\n');
}

// Para exportar a CSV.
export const filasVencidos = (vencidos) =>
  vencidos.map((v) => ({
    curso: v.curso,
    usuario: v.usuario_nombre,
    libro: v.libro_titulo,
    prestado: v.fecha_prestamo,
    vencia: v.fecha_devolucion_esperada,
    dias_de_atraso: v.dias,
  }));

// Aperturas de recursos digitales: ranking y total (contador anónimo, spec 008 R27).
export function rankingAperturas(recursos, limite = 10) {
  const ordenados = [...recursos].filter((r) => r.aperturas > 0).sort((a, b) => b.aperturas - a.aperturas);
  return { total: recursos.reduce((s, r) => s + (r.aperturas || 0), 0), top: ordenados.slice(0, limite), sinAbrir: recursos.filter((r) => r.activo && !r.aperturas).length };
}
