import { describe, expect, it } from 'vitest';
import { normalizarBiblioteca, normalizarRecursos, ubicacionCompleta } from './biblioteca';

describe('normalizarBiblioteca (spec 006 R20–R22)', () => {
  it('toma los datos de la base y no inventa los vacíos', () => {
    const b = normalizarBiblioteca({ id: '1', slug: 'sarmiento', nombre: 'Biblioteca Sarmiento', escuela: null, tema: 'bosque' });
    expect(b).toMatchObject({ nombre: 'Biblioteca Sarmiento', escuela: '', tema: 'bosque', logo_url: null, recursos: [] });
  });

  it('un tema desconocido vuelve a cálido', () => {
    expect(normalizarBiblioteca({ nombre: 'X', tema: 'neon' }).tema).toBe('calido');
  });

  it('descarta un logo con URL no http(s)', () => {
    expect(normalizarBiblioteca({ nombre: 'X', logo_url: 'javascript:alert(1)' }).logo_url).toBeNull();
    expect(normalizarBiblioteca({ nombre: 'X', logo_url: 'https://x.org/logo.png' }).logo_url).toBe('https://x.org/logo.png');
  });
});

describe('normalizarRecursos', () => {
  it('filtra enlaces inseguros o incompletos y completa el ícono', () => {
    const r = normalizarRecursos([
      { titulo: 'Bien', url: 'https://ejemplo.org' },
      { titulo: 'Malo', url: 'javascript:alert(1)' },
      { titulo: '', url: 'https://x.org' },
      null,
      { titulo: 'Sin url' },
    ]);
    expect(r).toEqual([{ icono: '🔗', titulo: 'Bien', descripcion: '', url: 'https://ejemplo.org' }]);
  });

  it('si no es un arreglo devuelve vacío', () => {
    expect(normalizarRecursos(undefined)).toEqual([]);
    expect(normalizarRecursos({})).toEqual([]);
  });
});

describe('ubicacionCompleta', () => {
  it('une dirección y localidad omitiendo vacíos', () => {
    expect(ubicacionCompleta({ direccion: 'Eva Perón 651', localidad: 'General Ramírez' })).toBe('Eva Perón 651, General Ramírez');
    expect(ubicacionCompleta({ direccion: '', localidad: 'Paraná' })).toBe('Paraná');
  });
});
