import { describe, expect, it } from 'vitest';
import { aCompletar, aplicarSugerencia, buscarEnMiBiblioteca, combinarFicha, similitud, sugerirClasificacion } from './catalogarRapido';

const libros = [
  { id: 1, titulo: 'Martín Fierro', autor: 'José Hernández', isbn: '978-950-07-1234-5', obras: { cdu_clase: '8', cdu: '821.134.2', niveles: ['secundario'], areas: ['Lengua'] } },
  { id: 2, titulo: 'La vuelta de Martín Fierro', autor: 'José Hernández', isbn: null, obras: { cdu_clase: '8', cdu: '821.134.2', niveles: ['secundario'], areas: ['Lengua'] } },
  { id: 3, titulo: 'Atlas de Argentina', autor: '', isbn: null, obras: { cdu_clase: '', niveles: [] } },
  { id: 4, titulo: 'Cuentos de la selva', autor: 'Horacio Quiroga', isbn: null, obras: { cdu_clase: '8-LIJ', niveles: ['segundo_ciclo'], areas: ['Lengua'], genero: 'cuento' } },
];

describe('catalogador rápido', () => {
  it('similitud ignora tildes, mayúsculas, artículos y orden', () => {
    expect(similitud('El Martín Fierro', 'fierro martin')).toBe(1);
    expect(similitud('Atlas', 'Cuentos')).toBe(0);
  });

  it('busca en la biblioteca por ISBN, título o autor', () => {
    expect(buscarEnMiBiblioteca(libros, '9789500712345').map((l) => l.id)).toEqual([1]);
    expect(buscarEnMiBiblioteca(libros, 'martin fierro').map((l) => l.id)).toEqual([1, 2]);
    expect(buscarEnMiBiblioteca(libros, 'quiroga').map((l) => l.id)).toEqual([4]);
    expect(buscarEnMiBiblioteca(libros, 'geometría')).toEqual([]);
  });

  it('sugiere la clasificación de libros del mismo autor', () => {
    const s = sugerirClasificacion({ titulo: 'Poemas gauchescos', autor: 'José Hernández' }, libros);
    expect(s.cdu_clase).toBe('8');
    expect(s.niveles).toEqual(['secundario']);
    expect(s.basadoEn).toHaveLength(2);
    expect(sugerirClasificacion({ titulo: 'Química', autor: 'Nadie' }, libros)).toBeNull();
  });

  it('combina obra > sesión > sugerencia y dice el origen', () => {
    const sugerencia = { cdu_clase: '8', cdu: '821', niveles: ['secundario'], areas: ['Lengua'], genero: 'poesia', tipo_material: 'libro' };
    const sesion = { procedencia: 'donacion', cantidad: '3', ubicacion: 'Estante 2', cdu_clase: '', niveles: ['docentes'], areas: [], tipo_material: '' };
    const { ficha, origen } = combinarFicha({ titulo: 'Poemas', autor: 'Hernández, José' }, { sesion, sugerencia });
    expect(ficha.niveles).toEqual(['docentes']);
    expect(origen.niveles).toBe('sesion');
    expect(ficha.cdu_clase).toBe('8');
    expect(origen.cdu_clase).toBe('sugerida');
    expect(ficha.cdu).toBe('821');
    expect(ficha.cantidad_total).toBe('3');
    expect(ficha.procedencia).toBe('donacion');
    expect(ficha.signatura).toBe('821 HER p');
    const compartida = combinarFicha({ titulo: 'X', cdu_clase: '9', niveles: ['inicial'] }, { sesion, sugerencia, compartida: true });
    expect(compartida.origen.cdu_clase).toBe('compartida');
    expect(compartida.ficha.niveles).toEqual(['inicial']);
  });

  it('aplicar sugerencia no pisa lo elegido', () => {
    const f = aplicarSugerencia({ cdu_clase: '9', cdu: '', niveles: [], areas: ['Historia'], genero: '' }, { cdu_clase: '8', cdu: '821', niveles: ['secundario'], areas: ['Lengua'], genero: 'poesia' });
    expect(f).toEqual({ cdu_clase: '9', cdu: '', niveles: ['secundario'], areas: ['Historia'], genero: 'poesia' });
  });

  it('bandeja a completar', () => {
    expect(aCompletar(libros).map((l) => l.id)).toEqual([3]);
  });
});
