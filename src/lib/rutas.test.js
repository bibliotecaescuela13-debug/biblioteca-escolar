import { describe, expect, it } from 'vitest';
import { parsearRuta, rutaBiblioteca } from './rutas';

describe('parsearRuta (spec 006 R11)', () => {
  it('raíz es el inicio', () => {
    expect(parsearRuta('/')).toEqual({ tipo: 'inicio' });
    expect(parsearRuta('')).toEqual({ tipo: 'inicio' });
  });

  it('/b/:slug es una biblioteca (con o sin barra final)', () => {
    expect(parsearRuta('/b/mariano-moreno')).toEqual({ tipo: 'biblioteca', slug: 'mariano-moreno' });
    expect(parsearRuta('/b/mariano-moreno/')).toEqual({ tipo: 'biblioteca', slug: 'mariano-moreno' });
  });

  it('slugs inválidos y rutas desconocidas no se encuentran', () => {
    expect(parsearRuta('/b/AB')).toEqual({ tipo: 'no_encontrada' });
    expect(parsearRuta('/b/x/y')).toEqual({ tipo: 'no_encontrada' });
    expect(parsearRuta('/admin')).toEqual({ tipo: 'no_encontrada' });
    expect(parsearRuta('/b/<script>')).toEqual({ tipo: 'no_encontrada' });
  });

  it('rutaBiblioteca arma la URL', () => {
    expect(rutaBiblioteca('mariano-moreno')).toBe('/b/mariano-moreno');
  });
  it('reconoce el panel de super admin', () => {
    expect(parsearRuta('/superadmin')).toEqual({ tipo: 'superadmin' });
    expect(parsearRuta('/superadmin/x')).toEqual({ tipo: 'no_encontrada' });
  });
});

describe('parsearRuta con consulta (spec 013)', () => {
  it('ignora ?buscar= y #', () => {
    expect(parsearRuta('/b/mariano-moreno?buscar=Mart%C3%ADn')).toEqual({ tipo: 'biblioteca', slug: 'mariano-moreno' });
    expect(parsearRuta('/?x=1')).toEqual({ tipo: 'inicio' });
  });
});
