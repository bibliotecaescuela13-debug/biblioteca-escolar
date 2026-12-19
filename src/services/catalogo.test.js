import { describe, expect, it } from 'vitest';
import { CLASES_CDU, accionEscaneo, leerInventario, filtrarCatalogo, formatoInventario, listaDeTexto, mensajeCatalogo, signaturaSugerida, textoSobre } from './catalogo';

describe('signaturaSugerida', () => {
  it('CDU + 3 letras del apellido + inicial del título sin artículo', () => {
    expect(signaturaSugerida({ cdu: '82-1', autor: 'Hernández, José', titulo: 'Martín Fierro' })).toBe('82-1 HER m');
    expect(signaturaSugerida({ cdu_clase: '8-LIJ', autor: 'María Elena Walsh', titulo: 'El reino del revés' })).toBe('8-LIJ WAL r');
  });
  it('tolera datos faltantes', () => {
    expect(signaturaSugerida({ titulo: 'Atlas' })).toBe('a');
    expect(signaturaSugerida({})).toBe('');
  });
});

describe('colores CDU', () => {
  it('cada clase tiene color válido y el amarillo usa texto negro', () => {
    CLASES_CDU.forEach((c) => expect(c.color).toMatch(/^#[0-9a-f]{6}$/));
    expect(textoSobre('#facc15')).toBe('#000000');
    expect(textoSobre('#2563eb')).toBe('#ffffff');
  });
});

describe('utilidades', () => {
  it('inventario a 6 dígitos, listas y mensajes', () => {
    expect(formatoInventario(42)).toBe('000042');
    expect(listaDeTexto('a, b,,a ')).toEqual(['a', 'b']);
    expect(mensajeCatalogo({ code: '23503' })).toMatch(/baja/);
  });
});

describe('filtrarCatalogo (OPAC)', () => {
  const libros = [
    { titulo: 'Martín Fierro', autor: 'Hernández', obras: { cdu_clase: '8', niveles: ['secundario'], areas: ['Literatura'], genero: 'poesia', materias: ['Gauchos'] } },
    { titulo: 'Atlas', autor: null, obras: { cdu_clase: '9', niveles: ['segundo_ciclo'], areas: [], tipo_material: 'mapa' } },
    { titulo: 'Sin obra' },
  ];
  it('filtra por texto (sin tildes, incluye materias) y por clasificación', () => {
    expect(filtrarCatalogo(libros, { texto: 'martin' })).toHaveLength(1);
    expect(filtrarCatalogo(libros, { texto: 'gauchos' })).toHaveLength(1);
    expect(filtrarCatalogo(libros, { nivel: 'segundo_ciclo' })[0].titulo).toBe('Atlas');
    expect(filtrarCatalogo(libros, { tipo: 'libro' }).map((l) => l.titulo)).toEqual(['Martín Fierro', 'Sin obra']);
    expect(filtrarCatalogo(libros, { clase: '8', genero: 'poesia', area: 'Literatura' })).toHaveLength(1);
    expect(filtrarCatalogo(libros)).toHaveLength(3);
  });
});

describe('escaneo (R13–R14)', () => {
  it('lee el inventario del código', () => {
    expect(leerInventario(' 000042\n')).toBe(42);
    expect(leerInventario('0')).toBeNull();
    expect(leerInventario('978-950')).toBeNull();
    expect(leerInventario('')).toBeNull();
  });
  it('decide la acción', () => {
    expect(accionEscaneo(null, null)).toBe('inexistente');
    expect(accionEscaneo({ id: 'e' }, { id: 'p' })).toBe('devolver');
    expect(accionEscaneo({ id: 'e', baja_fecha: '2027-01-01' }, null)).toBe('baja');
    expect(accionEscaneo({ id: 'e' }, null)).toBe('prestar');
  });
});
