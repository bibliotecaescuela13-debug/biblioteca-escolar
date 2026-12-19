import { agregarEjemplares, crearLibro, registrarMaterias, signaturaSugerida } from './catalogo';
import { LIBRO_VACIO, filaLibro, filaObra } from './formularios';
import { actualizarObra, normalizarIsbn, puedeEditarObra } from './obras';

// Catalogador rápido (spec 011). Arriba, funciones puras con tests; abajo, la escritura.

const VACIAS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'y', 'e', 'o', 'en', 'a', 'al', 'con', 'por', 'para', 'the', 'of', 'and']);

export const normalizar = (t) =>
  String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

export const palabras = (t) => normalizar(t).split(' ').filter((p) => p.length > 1 && !VACIAS.has(p));

// Coincidencia de palabras (Jaccard): 1 = mismas palabras, sin importar orden, tildes ni mayúsculas.
export function similitud(a, b) {
  const A = new Set(palabras(a));
  const B = new Set(palabras(b));
  if (!A.size || !B.size) return 0;
  const comunes = [...A].filter((p) => B.has(p)).length;
  return comunes / (A.size + B.size - comunes);
}

// ¿El término está contenido en el texto? Todas sus palabras, en cualquier orden.
const contiene = (texto, termino) => {
  const t = new Set(palabras(texto));
  const q = palabras(termino);
  return q.length > 0 && q.every((p) => [...t].some((x) => x.startsWith(p)));
};

// R1.1: libros de esta biblioteca que coinciden con lo buscado (ISBN exacto, o título/autor).
export function buscarEnMiBiblioteca(libros, termino, limite = 5) {
  const isbn = normalizarIsbn(termino);
  if (isbn && isbn.length >= 10 && /^\d/.test(isbn) && !/[a-wyz]/i.test(termino)) {
    return libros.filter((l) => normalizarIsbn(l.isbn) === isbn);
  }
  return libros
    .map((l) => {
      const enTitulo = contiene(l.titulo, termino) ? 1 : 0;
      const enAutor = contiene(l.autor, termino) ? 0.8 : 0;
      const puntaje = Math.max(enTitulo, enAutor, similitud(l.titulo, termino));
      return { libro: l, puntaje };
    })
    .filter((x) => x.puntaje >= 0.5)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, limite)
    .map((x) => x.libro);
}

const masVotado = (votos) => {
  const orden = Object.entries(votos).sort((a, b) => b[1] - a[1]);
  return orden.length ? orden[0][0] : '';
};

// R3: clasificación más usada en libros parecidos de esta biblioteca (mismo autor o título similar).
export function sugerirClasificacion({ titulo, autor }, libros) {
  const autorN = normalizar(autor);
  const parecidos = libros
    .filter((l) => l.obras?.cdu_clase)
    .map((l) => {
      let peso = 0;
      if (autorN && normalizar(l.autor) === autorN) peso += 3;
      const s = similitud(l.titulo, titulo);
      if (s >= 0.25) peso += s * 2;
      return { l, peso };
    })
    .filter((x) => x.peso >= 0.5);
  if (!parecidos.length) return null;

  const votos = { cdu_clase: {}, cdu: {}, genero: {}, tipo_material: {}, niveles: {}, areas: {} };
  for (const { l, peso } of parecidos) {
    const o = l.obras;
    for (const k of ['cdu_clase', 'cdu', 'genero', 'tipo_material']) if (o[k]) votos[k][o[k]] = (votos[k][o[k]] || 0) + peso;
    for (const k of ['niveles', 'areas']) for (const v of o[k] || []) votos[k][v] = (votos[k][v] || 0) + peso;
  }
  const total = parecidos.reduce((s, x) => s + x.peso, 0);
  const mayoria = (k) => Object.entries(votos[k]).filter(([, p]) => p >= total / 2).map(([v]) => v);
  const cduClase = masVotado(votos.cdu_clase);
  return {
    cdu_clase: cduClase,
    // El número CDU solo si es de la misma clase sugerida.
    cdu: Object.keys(votos.cdu).length ? masVotado(votos.cdu) : '',
    genero: masVotado(votos.genero),
    tipo_material: masVotado(votos.tipo_material),
    niveles: mayoria('niveles'),
    areas: mayoria('areas'),
    basadoEn: parecidos.sort((a, b) => b.peso - a.peso).map((x) => x.l.titulo),
  };
}

export const SESION_VACIA = {
  procedencia: 'compra', cantidad: '1', ubicacion: '', cdu_clase: '', niveles: [], areas: [], tipo_material: '',
};

// Ficha para confirmar: datos de la obra > sesión de carga > sugerencia. `origen` dice de dónde salió
// cada campo de clasificación, para mostrarlo.
export function combinarFicha(datos, { sesion = SESION_VACIA, sugerencia = null, compartida = false } = {}) {
  const ficha = {
    ...LIBRO_VACIO,
    titulo: datos.titulo || '',
    autor: datos.autor || '',
    isbn: datos.isbn || '',
    categoria: datos.categoria || '',
    portada_url: datos.portada_url || '',
    ubicacion: sesion.ubicacion || '',
    cantidad_total: sesion.cantidad || '1',
    procedencia: sesion.procedencia || 'compra',
  };
  const origen = {};
  const tomar = (k, deObra, deSesion, deSugerencia, vacio) => {
    const lleno = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
    if (lleno(deObra)) { ficha[k] = deObra; origen[k] = compartida ? 'compartida' : 'ficha'; return; }
    if (lleno(deSesion)) { ficha[k] = deSesion; origen[k] = 'sesion'; return; }
    if (lleno(deSugerencia)) { ficha[k] = deSugerencia; origen[k] = 'sugerida'; return; }
    ficha[k] = vacio;
  };
  const s = sugerencia || {};
  tomar('cdu_clase', datos.cdu_clase, sesion.cdu_clase, s.cdu_clase, '');
  tomar('cdu', datos.cdu, '', ficha.cdu_clase && s.cdu_clase === ficha.cdu_clase ? s.cdu : '', '');
  tomar('niveles', datos.niveles, sesion.niveles, s.niveles, []);
  tomar('areas', datos.areas, sesion.areas, s.areas, []);
  tomar('genero', datos.genero, '', s.genero, '');
  tomar('tipo_material', datos.tipo_material, sesion.tipo_material, s.tipo_material, 'libro');
  ficha.materias = (datos.materias || []).join?.(', ') ?? datos.materias ?? '';
  ficha.signatura = signaturaSugerida(ficha);
  return { ficha, origen };
}

// Aplica una sugerencia solo a los campos de clasificación vacíos (no pisa lo que eligió la persona).
export function aplicarSugerencia(form, sugerencia) {
  const f = { ...form };
  for (const k of ['cdu_clase', 'genero']) if (!f[k] && sugerencia[k]) f[k] = sugerencia[k];
  if (!f.cdu && sugerencia.cdu && f.cdu_clase === sugerencia.cdu_clase) f.cdu = sugerencia.cdu;
  for (const k of ['niveles', 'areas']) if (!f[k]?.length && sugerencia[k]?.length) f[k] = sugerencia[k];
  return f;
}

// R5: libros con la ficha incompleta.
export function faltantes(libro) {
  const f = [];
  if (!libro.obras?.cdu_clase) f.push('CDU');
  if (!libro.autor) f.push('autor');
  if (!libro.obras?.niveles?.length) f.push('nivel');
  return f;
}
export const aCompletar = (libros) => libros.filter((l) => faltantes(l).length > 0);

// --- Escritura -----------------------------------------------------------------------------------

// Crea el libro (y su obra, si no viene de una compartida) con sus ejemplares. Devuelve el libro creado.
export async function catalogar(ficha, { bibliotecaId, obraId = null }) {
  const fila = filaLibro({ ...ficha, signatura: ficha.signatura || signaturaSugerida(ficha) }, { editando: false, obraId });
  const creado = await crearLibro(fila, bibliotecaId);
  await agregarEjemplares(creado.id, Math.max(1, parseInt(ficha.cantidad_total, 10) || 1), ficha.procedencia);
  // Una ficha compartida elegida se usa tal cual. La nueva se clasifica si la base lo permite (R18:
  // si el trigger la unió por ISBN a la obra de otra escuela, no se toca).
  if (!obraId && await puedeEditarObra(creado.obra_id).catch(() => false)) {
    const obra = filaObra(ficha);
    await actualizarObra(creado.obra_id, obra);
    await registrarMaterias(bibliotecaId, obra.materias);
  }
  return creado;
}
