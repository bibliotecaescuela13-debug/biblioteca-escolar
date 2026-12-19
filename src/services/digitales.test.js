import { describe, expect, it } from 'vitest';
import { esUrlSegura, formatoDesdeUrl, parseLoteDigital, textoReporteSocios, unirCatalogo } from './digitales';
import { filtrarCatalogo } from './catalogo';

describe('unirCatalogo (R22–R23)', () => {
  const libros = [{ id: 'l1', titulo: 'Martín Fierro', obra_id: 'o1', obras: { niveles: ['secundario'] } }, { id: 'l2', titulo: 'Atlas', obra_id: null }];
  const recursos = [
    { id: 'r1', obra_id: 'o1', formato: 'audiolibro', obras: { titulo: 'Martín Fierro' } },
    { id: 'r2', obra_id: 'o2', formato: 'pelicula', obras: { titulo: 'Corazón', autor: 'De Amicis', niveles: ['segundo_ciclo'] } },
    { id: 'r3', obra_id: 'o2', formato: 'libro_digital', obras: { titulo: 'Corazón' } },
  ];
  const items = unirCatalogo(libros, recursos);
  it('una ficha por obra: libro con su recurso y obra solo digital aparte', () => {
    expect(items.map((i) => i.titulo)).toEqual(['Atlas', 'Corazón', 'Martín Fierro']);
    expect(items.find((i) => i.id === 'l1').recursos.map((r) => r.id)).toEqual(['r1']);
    expect(items.find((i) => i.titulo === 'Corazón')).toMatchObject({ fisico: false, autor: 'De Amicis' });
    expect(items.find((i) => i.titulo === 'Corazón').recursos).toHaveLength(2);
  });
  it('los filtros del OPAC devuelven físicos y digitales juntos (CA5)', () => {
    expect(filtrarCatalogo(items, { nivel: 'segundo_ciclo' }).map((i) => i.titulo)).toEqual(['Corazón']);
    expect(filtrarCatalogo(items, { soporte: 'digital' }).map((i) => i.titulo)).toEqual(['Corazón', 'Martín Fierro']);
    expect(filtrarCatalogo(items, { soporte: 'fisico' }).map((i) => i.titulo)).toEqual(['Atlas', 'Martín Fierro']);
  });
});

describe('textoReporteSocios (R24c)', () => {
  const filas = [{ email: 'a@x.com' }, { email: 'b@x.com' }, { email: 'c@x.com', baja_en: '2027-03-05' }];
  it('todos: uno por línea, separados por coma, sin bajas', () => {
    expect(textoReporteSocios(filas)).toBe('a@x.com,\nb@x.com\n');
  });
  it('desde una fecha: altas y bajas en secciones', () => {
    const t = textoReporteSocios(filas, '2027-03-01');
    expect(t).toContain('DAR ACCESO (altas desde 2027-03-01): 2\na@x.com,\nb@x.com');
    expect(t).toContain('QUITAR ACCESO (bajas desde 2027-03-01): 1\nc@x.com');
  });
  it('vacío no rompe', () => {
    expect(textoReporteSocios([])).toBe('\n');
  });
});

describe('esUrlSegura (R25)', () => {
  it('solo https sin espacios', () => {
    expect(esUrlSegura('https://drive.google.com/x')).toBe(true);
    expect(esUrlSegura('http://x.com')).toBe(false);
    expect(esUrlSegura('javascript:alert(1)')).toBe(false);
    expect(esUrlSegura('https://a b')).toBe(false);
  });
});

describe('lote de recursos digitales', () => {
  it('lee título + URL con distintos separadores y saltea el encabezado', () => {
    const t = [
      'Título\tURL',
      'Martín Fierro\thttps://drive.google.com/file/d/abc/view',
      'Canción con todos; https://www.youtube.com/watch?v=x1',
      'https://open.spotify.com/episode/9 | Podcast de ciencia',
      '',
      'El Principito, https://ejemplo.org/principito.pdf',
    ].join('\n');
    const filas = parseLoteDigital(t);
    expect(filas.map((f) => [f.titulo, f.formato, f.error])).toEqual([
      ['Martín Fierro', 'libro_digital', null],
      ['Canción con todos', 'video', null],
      ['Podcast de ciencia', 'podcast', null],
      ['El Principito', 'libro_digital', null],
    ]);
    expect(filas[0].url).toBe('https://drive.google.com/file/d/abc/view');
  });

  it('marca errores por línea', () => {
    const filas = parseLoteDigital('Sin url\nhttp://inseguro.com/a Algo\nhttps://a.com/x\nOtro https://a.com/x', { formato: 'sitio' });
    expect(filas.map((f) => f.error)).toEqual(['Falta la URL', 'La URL tiene que empezar con https://', 'Falta el título', 'URL repetida en el lote']);
    expect(filas[3].formato).toBe('sitio');
  });

  it('formato desde la URL', () => {
    expect(formatoDesdeUrl('https://youtu.be/x')).toBe('video');
    expect(formatoDesdeUrl('https://soundcloud.com/a')).toBe('musica');
    expect(formatoDesdeUrl('https://educ.ar/recurso', 'sitio')).toBe('sitio');
  });
});
