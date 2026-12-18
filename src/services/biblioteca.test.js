import { describe, expect, it } from 'vitest';
import { BIBLIOTECA_RESPALDO, normalizarBiblioteca, ubicacionCompleta } from './biblioteca';

describe('normalizarBiblioteca (spec 006 R20–R22)', () => {
  it('sin fila usa el respaldo', () => {
    expect(normalizarBiblioteca(null)).toEqual(BIBLIOTECA_RESPALDO);
  });

  it('toma los datos de la base y completa vacíos con el respaldo', () => {
    const b = normalizarBiblioteca({ nombre: 'Biblioteca Sarmiento', escuela: '', tema: 'bosque', logo_url: null });
    expect(b.nombre).toBe('Biblioteca Sarmiento');
    expect(b.escuela).toBe(BIBLIOTECA_RESPALDO.escuela);
    expect(b.tema).toBe('bosque');
    expect(b.logo_url).toBeNull();
  });

  it('un tema desconocido vuelve a cálido', () => {
    expect(normalizarBiblioteca({ nombre: 'X', tema: 'neon' }).tema).toBe('calido');
  });
});

describe('ubicacionCompleta', () => {
  it('une dirección y localidad omitiendo vacíos', () => {
    expect(ubicacionCompleta({ direccion: 'Eva Perón 651', localidad: 'General Ramírez' })).toBe('Eva Perón 651, General Ramírez');
    expect(ubicacionCompleta({ direccion: null, localidad: 'Paraná' })).toBe('Paraná');
  });
});
