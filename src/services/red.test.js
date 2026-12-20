import { describe, expect, it } from 'vitest';
import { agruparPorLocalidad, agruparPorObra, filtrarBibliotecas, localidades } from './red';

const bs = [
  { slug: 'e13', nombre: 'Mariano Moreno', escuela: 'Escuela N.º 13', localidad: 'General Ramírez', departamento: 'Diamante' },
  { slug: 'e5', nombre: 'Biblioteca Sarmiento', escuela: 'Escuela N.º 5', localidad: 'General Ramírez', departamento: 'Diamante' },
  { slug: 'n1', nombre: 'Alfonsina', escuela: 'Escuela Normal', localidad: 'Nogoyá', departamento: 'Nogoyá' },
  { slug: 'x', nombre: 'Nueva', localidad: '' },
];

describe('portal de la red', () => {
  it('agrupa por localidad, muestra el departamento si hay varios y deja "Sin localidad" al final', () => {
    const g = agruparPorLocalidad(bs);
    expect(g.map((x) => x.localidad)).toEqual(['General Ramírez (Dpto. Diamante)', 'Nogoyá (Dpto. Nogoyá)', 'Sin localidad']);
    expect(g[0].bibliotecas.map((b) => b.slug)).toEqual(['e5', 'e13']);
    expect(agruparPorLocalidad(bs.slice(0, 2))[0].localidad).toBe('General Ramírez');
  });

  it('filtra sin tildes por escuela o localidad', () => {
    expect(filtrarBibliotecas(bs, 'ramirez').map((b) => b.slug)).toEqual(['e13', 'e5']);
    expect(filtrarBibliotecas(bs, 'normal').map((b) => b.slug)).toEqual(['n1']);
    expect(filtrarBibliotecas(bs, '', 'Nogoyá').map((b) => b.slug)).toEqual(['n1']);
    expect(localidades(bs)).toEqual(['General Ramírez', 'Nogoyá']);
  });

  it('agrupa los libros de la red por obra con disponibilidad por biblioteca', () => {
    const libros = [
      { titulo: 'Martín Fierro', autor: 'Hernández', obra_id: 'o1', cantidad_disponible: 0, cantidad_total: 1, bibliotecas: { slug: 'e5', nombre: 'Sarmiento', localidad: 'GR' } },
      { titulo: 'Martín Fierro', autor: 'Hernández', obra_id: 'o1', cantidad_disponible: 2, cantidad_total: 2, bibliotecas: { slug: 'e13', nombre: 'Mariano Moreno', localidad: 'GR' } },
      { titulo: 'Rayuela', autor: 'Cortázar', obra_id: null, cantidad_disponible: 1, cantidad_total: 1, bibliotecas: { slug: 'n1', nombre: 'Alfonsina', localidad: 'Nogoyá' } },
      { titulo: 'Oculto', obra_id: 'o9', bibliotecas: null },
    ];
    const r = agruparPorObra(libros);
    expect(r).toHaveLength(2);
    expect(r[0].disponibles).toBe(2);
    expect(r[0].en.map((x) => x.slug)).toEqual(['e13', 'e5']);
  });
});
